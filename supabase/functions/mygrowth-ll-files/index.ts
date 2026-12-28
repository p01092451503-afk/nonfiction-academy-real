// Learning Leader 관련 자료: 비공개 저장소에 올리고, 요청마다 열람 범위를 확인해 내려 줍니다.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { validateUpload } from './format.ts';

const MAX_BYTES = 50 * 1024 * 1024;
const id = z.string().uuid();
const json = (status: number, message: string) => new Response(JSON.stringify({ message }), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, '지원하지 않는 요청입니다.');
  const base = Deno.env.get('SUPABASE_URL'), anon = Deno.env.get('SUPABASE_ANON_KEY'), service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const auth = req.headers.get('Authorization');
  if (!base || !anon || !service || !auth) return json(401, '로그인이 필요합니다.');
  const caller = { apikey: anon, Authorization: auth, 'Content-Type': 'application/json' };
  const admin = { apikey: service, Authorization: 'Bearer ' + service };
  // 권한 판단은 모두 호출자 자신의 권한으로 서버 기능을 불러서 합니다.
  async function rpc(name: string, body: unknown) {
    const r = await fetch(`${base}/rest/v1/rpc/${name}`, { method: 'POST', headers: caller, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('권한 또는 입력을 확인하십시오.');
    return await r.json();
  }
  try {
    const identity = await fetch(`${base}/auth/v1/user`, { headers: caller });
    if (!identity.ok) return json(401, '로그인을 다시 확인하십시오.');
    const user = await identity.json();

    if (req.headers.get('Content-Type')?.includes('multipart/form-data')) {
      if (Number(req.headers.get('Content-Length') ?? 0) > MAX_BYTES + 65536) return json(413, '파일은 50MB 이하만 가능합니다.');
      const form = await req.formData();
      const file = form.get('file'), content = id.safeParse(form.get('content'));
      if (!(file instanceof File) || !content.success || file.size > MAX_BYTES) return json(400, '파일과 콘텐츠를 확인하십시오.');
      if (!(await rpc('mygrowth_ll_can_edit', { _content: content.data }))) return json(403, '등록 권한이 없습니다.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const safeName = file.name.replace(/^.*[\\/]/, '');
      validateUpload(safeName, bytes);
      const reserved = await rpc('mygrowth_ll_file_reserve', { _content: content.data, _filename: safeName, _bytes: bytes.length });
      const saved = await fetch(`${base}/storage/v1/object/mygrowth-materials/${reserved.path}`, { method: 'POST', headers: { ...admin, 'Content-Type': 'application/octet-stream', 'x-upsert': 'false' }, body: bytes });
      if (!saved.ok) return json(500, '파일을 저장하지 못했습니다. 다시 등록하십시오.');
      if (!(await rpc('mygrowth_ll_can_edit', { _content: content.data }))) return json(403, '권한이 변경되어 자료를 공개하지 않았습니다.');
      const finalized = await fetch(`${base}/rest/v1/mygrowth_ll_files?id=eq.${reserved.id}&uploaded_by=eq.${user.id}`, { method: 'PATCH', headers: { ...admin, 'Content-Type': 'application/json' }, body: JSON.stringify({ ready: true }) });
      if (!finalized.ok) return json(500, '자료 등록 결과를 확인하지 못했습니다.');
      return json(200, '관련 자료를 등록했습니다.');
    }

    const body = z.object({ file: id }).safeParse(await req.json().catch(() => null));
    if (!body.success) return json(400, '자료를 확인하십시오.');
    const access = () => rpc('mygrowth_ll_file_access', { _file: body.data.file });
    let material: { path: string; filename: string };
    try { material = await access(); } catch { return json(403, '현재 열람 범위가 아닙니다.'); }
    const stored = await fetch(`${base}/storage/v1/object/authenticated/mygrowth-materials/${material.path}`, { headers: admin });
    if (!stored.ok) return json(404, '파일을 확인하지 못했습니다.');
    const blob = await stored.blob();
    try { await access(); } catch { return json(403, '현재 열람 범위가 아닙니다.'); }
    return new Response(blob, { headers: { ...corsHeaders, 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(material.filename)}` } });
  } catch (e) {
    console.error('관련 자료 처리 실패', e instanceof Error ? e.message : '알 수 없는 오류');
    return json(400, '파일 형식과 현재 권한을 확인하십시오.');
  }
});
