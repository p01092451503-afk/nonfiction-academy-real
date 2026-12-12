// Sauron(웹헤즈 내부 관제) 수집기. 숫자 집계와 오류 메시지 앞부분만 보낸다.
// 비밀값(secret, cron_token)은 로그·응답에 절대 쓰지 않는다. 어떤 경우든 예외 없이 끝내고 재시도는 다음 주기에 맡긴다.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { createHash, timingSafeEqual } from 'node:crypto'
import { authenticateCronRequest } from '../_shared/cron-auth.ts'

const AGENT_VERSION = '1.0.0'
const BUDGET_MS = 9500
const SNAPSHOT_KEYS = ['online_5m', 'online_15m', 'active_1h', 'total_users', 'signups_today', 'logins_today', 'errors_5m', 'errors_24h', 'errors_open', 'traffic_events_5m', 'traffic_bytes_today', 'db_size_mb', 'storage_mb', 'has_presence', 'has_error_log'] as const

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest()
const sameToken = (a: string, b: string) => timingSafeEqual(digest(a), digest(b))
const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('')

async function sign(secret: string, text: string) {
  // key는 hex 문자열을 디코딩하지 않고 UTF-8 바이트 그대로 쓴다.
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text)))
}

/** 상태 코드만 돌려준다. 네트워크 오류·시간 초과는 0과 짧은 사유. */
async function post(url: string, headers: Record<string, string>, body: string, timeoutMs: number): Promise<{ status: number; reason?: string }> {
  try {
    const res = await fetch(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(Math.max(500, timeoutMs)) })
    await res.body?.cancel()
    return { status: res.status }
  } catch (error) {
    const name = (error as Error)?.name
    return { status: 0, reason: name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'network error' }
  }
}

Deno.serve(async req => {
  const started = Date.now()
  try {
    const base = Deno.env.get('SUPABASE_URL'), service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!base || !service) return json(401, {})
    const db = createClient(base, service, { auth: { persistSession: false } })
    const { data: config } = await db.from('sauron_agent_config').select('*').eq('id', 1).maybeSingle()

    // 인증: x-sauron-cron 토큰(수동·직접 호출) 또는 플랫폼 관리형 예약의 서명된 호출만 받는다.
    const provided = req.headers.get('x-sauron-cron') ?? ''
    const tokenOk = Boolean(config?.cron_token) && provided.length > 0 && sameToken(provided, config.cron_token)
    const managedOk = !tokenOk && req.headers.has('authorization') && authenticateCronRequest(req) === null
    if (!config || (!tokenOk && !managedOk)) return json(401, {})

    const save = async (patch: Record<string, unknown>) => { await db.from('sauron_agent_config').update(patch).eq('id', 1) }
    const root = String(config.sauron_url).replace(/\/+$/, '')
    let registered = config.registered === true
    let registerError: string | null = null

    if (!registered) {
      const r = await post(`${root}/api/agent/register`, { 'Content-Type': 'application/json' },
        JSON.stringify({ lovable_project_id: config.lovable_project_id, project_name: config.project_name, secret: config.secret, agent_version: AGENT_VERSION }), 3000)
      if (r.status === 200 || r.status === 201) registered = true
      else if (r.status === 409) { registered = true; registerError = 'register 409' }
      else registerError = `register ${r.status || r.reason}`
      await save({ registered, last_error: registerError })
    }

    const since = config.last_error_sync_at ?? new Date(Date.now() - 10 * 60_000).toISOString()
    const { data: metrics, error: metricsError } = await db.rpc('sauron_collect_metrics', { since })
    if (metricsError || !metrics) {
      await save({ last_push_at: new Date().toISOString(), last_status: 'error', last_error: 'collect failed' })
      return json(200, { ok: false, status: 'error' })
    }

    const snapshot: Record<string, unknown> = { captured_at: new Date().toISOString() }
    for (const key of SNAPSHOT_KEYS) snapshot[key] = metrics[key] ?? null
    const body = JSON.stringify({ snapshot, errors: Array.isArray(metrics.recent_errors) ? metrics.recent_errors : [] })
    const ts = new Date().toISOString()
    const sig = await sign(config.secret, `${ts}.${body}`)
    const pushed = await post(`${root}/api/agent/snapshot`, { 'Content-Type': 'application/json', 'x-sauron-agent': config.lovable_project_id, 'x-sauron-ts': ts, 'x-sauron-sig': sig }, body,
      Math.min(8000, BUDGET_MS - (Date.now() - started)))

    const now = new Date().toISOString()
    const patch: Record<string, unknown> = { last_push_at: now }
    if (pushed.status === 200) Object.assign(patch, { last_status: 'ok', last_error: null, last_error_sync_at: now })
    else if (pushed.status === 202) patch.last_status = 'pending'
    else if (pushed.status === 403) patch.last_status = 'revoked'
    else if (pushed.status === 409) patch.last_status = 'unlinked'
    else if (pushed.status === 401) Object.assign(patch, { last_status: 'unauthorized', registered: false })
    else Object.assign(patch, { last_status: 'error', last_error: [registerError, `snapshot ${pushed.status || pushed.reason}`].filter(Boolean).join('; ') })
    await save(patch)
    return json(200, { ok: pushed.status === 200, status: patch.last_status })
  } catch {
    console.error('sauron-agent: unexpected failure')
    return json(200, { ok: false, status: 'error' })
  }
})
