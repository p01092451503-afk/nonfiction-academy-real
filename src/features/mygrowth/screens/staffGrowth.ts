/** 직원별 성장 현황(2026-12-08 검수 T3): 서버가 돌려준 범위 안에서만 국가·매장·이름으로 거릅니다. */
export interface StaffGrowthRow {
  user_id: string; full_name: string; branch_id: string; branch_name: string; country: string | null;
  offline_attended: number; trainer_coaching: number; manager_coaching: number;
  academy_enrolled: number | null; academy_completed: number | null; academy_avg_progress: number | null;
}
export interface StoreSummary {
  branch_id: string; branch_name: string; country: string; staff: number;
  offline_attended: number; trainer_coaching: number; manager_coaching: number;
  academy_completed: number | null; academy_avg_progress: number | null;
}
/** 국가 값이 비어 있는 지점은 빈 문자열 키로 묶고 화면에서 「미지정」으로 보여 줍니다. */
export const countryKey = (country: string | null | undefined) => (country ?? '').trim().toUpperCase();

export function filterStaff(rows: StaffGrowthRow[], f: { country?: string; store?: string; q?: string }): StaffGrowthRow[] {
  const q = (f.q ?? '').trim().toLocaleLowerCase();
  return rows.filter(r =>
    (f.country === undefined || f.country === 'all' || countryKey(r.country) === (f.country === 'none' ? '' : f.country)) &&
    (!f.store || f.store === 'all' || r.branch_id === f.store) &&
    (!q || r.full_name.toLocaleLowerCase().includes(q)));
}

export function summarizeStores(rows: StaffGrowthRow[]): StoreSummary[] {
  const map = new Map<string, StoreSummary & { progressSum: number; progressN: number }>();
  for (const r of rows) {
    const s = map.get(r.branch_id) ?? { branch_id: r.branch_id, branch_name: r.branch_name, country: countryKey(r.country), staff: 0, offline_attended: 0, trainer_coaching: 0, manager_coaching: 0, academy_completed: null, academy_avg_progress: null, progressSum: 0, progressN: 0 };
    s.staff += 1; s.offline_attended += r.offline_attended; s.trainer_coaching += r.trainer_coaching; s.manager_coaching += r.manager_coaching;
    if (r.academy_completed !== null) s.academy_completed = (s.academy_completed ?? 0) + r.academy_completed;
    if (r.academy_avg_progress !== null) { s.progressSum += r.academy_avg_progress; s.progressN += 1; s.academy_avg_progress = Math.round(s.progressSum / s.progressN); }
    map.set(r.branch_id, s);
  }
  return [...map.values()].map(({ progressSum: _s, progressN: _n, ...store }) => store).sort((a, b) => a.branch_name.localeCompare(b.branch_name, 'ko'));
}
