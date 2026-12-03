import { z } from 'zod';

// 성장 통계: 서버가 모아 준 숫자를 화면용 비율·단계로 바꾼다. 무엇을 볼 수 있는지는 서버 함수가 정한다.
const n = z.coerce.number();
export const statsSchema = z.object({
  totals: z.object({ staff: n, participants: n, coached: n, education_sessions: n, field_sessions: n, manager_sessions: n, education_minutes: n, field_minutes: n, manager_minutes: n, online_minutes: n, education_targets: n, education_attended: n, plans_needed: n, plans_written: n, plans_completed: n, plans_not_completed: n, plans_pending: n }),
  monthly: z.array(z.object({ month: z.string(), education_sessions: n, field_sessions: n, manager_sessions: n, education_minutes: n, field_minutes: n, manager_minutes: n })),
  branches: z.array(z.object({ branch_id: z.string(), branch_name: z.string(), staff: n, coached: n, online_minutes: n, education_minutes: n, field_minutes: n, manager_minutes: n, plans_needed: n, plans_written: n, plans_completed: n })),
  leaders: z.array(z.object({ user_id: z.string(), name: z.string(), role: z.enum(['trainer', 'store_manager']), sessions: n, employees: n, minutes: n })),
});
export type GrowthStats = z.infer<typeof statsSchema>;
export type Totals = GrowthStats['totals'];

/** 백분율(정수). 분모가 0이면 계산할 수 없으므로 null. */
export function pct(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}
export const pctText = (v: number | null) => (v === null ? '–' : `${v}%`);

/** 실행 계획 진행 단계: 코칭 참석 → 계획 작성 → 판정 완료 → 이행완료. 비율은 첫 단계 대비. */
export function planFunnel(t: Totals) {
  const judged = t.plans_completed + t.plans_not_completed;
  return [
    { key: 'attended', label: '필드 코칭 참석', value: t.plans_needed },
    { key: 'written', label: '실행 계획 작성', value: t.plans_written },
    { key: 'judged', label: '후속 판정 완료', value: judged },
    { key: 'completed', label: '이행완료', value: t.plans_completed },
  ].map(s => ({ ...s, share: pct(s.value, t.plans_needed) ?? 0 }));
}

/** 실행 계획의 현재 상태 분포. 작성 대기 = 코칭에 참석했지만 계획이 없는 건수. */
export function planStates(t: Totals) {
  return [
    { key: 'completed', label: '이행완료', value: t.plans_completed },
    { key: 'not_completed', label: '미이행', value: t.plans_not_completed },
    { key: 'pending', label: '판정 대기', value: t.plans_pending },
    { key: 'unwritten', label: '작성 대기', value: Math.max(0, t.plans_needed - t.plans_written) },
  ];
}

export const totalMinutes = (t: Pick<Totals, 'education_minutes' | 'field_minutes' | 'manager_minutes'>) => t.education_minutes + t.field_minutes + t.manager_minutes;
/** 차트용 시간 단위(소수 첫째 자리). */
export const hours = (minutes: number) => Math.round(minutes / 6) / 10;

const pad = (v: number) => String(v).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** 빠른 기간 선택. today는 한국 날짜(YYYY-MM-DD). */
export function quickPeriod(kind: 'year' | 'quarter' | 'month', today: string) {
  const [y, m] = today.split('-').map(Number);
  if (kind === 'year') return { from: `${y}-01-01`, to: today };
  if (kind === 'month') return { from: `${y}-${pad(m)}-01`, to: today };
  return { from: iso(new Date(y, m - 3, 1)), to: today };
}
