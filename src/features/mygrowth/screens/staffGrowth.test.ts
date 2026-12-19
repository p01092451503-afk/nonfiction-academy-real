import { describe, expect, it } from 'vitest';
import { countryKey, filterStaff, summarizeStores, type StaffGrowthRow } from './staffGrowth';

const row = (id: string, branch: string, country: string | null, extra: Partial<StaffGrowthRow> = {}): StaffGrowthRow => ({ user_id: id, full_name: `직원${id}`, branch_id: branch, branch_name: `${branch}점`, country, offline_attended: 1, trainer_coaching: 2, manager_coaching: 0, academy_enrolled: 2, academy_completed: 1, academy_avg_progress: 50, ...extra });

describe('직원별 성장 현황', () => {
  it('국가 기준은 지점의 국가 값이며 비어 있으면 미지정(빈 키)으로 묶습니다', () => {
    expect(countryKey(' kr ')).toBe('KR');
    expect(countryKey(null)).toBe('');
    const rows = [row('1', 'a', 'KR'), row('2', 'b', null), row('3', 'c', 'JP')];
    expect(filterStaff(rows, { country: 'none' }).map(r => r.user_id)).toEqual(['2']);
    expect(filterStaff(rows, { country: 'KR' }).map(r => r.user_id)).toEqual(['1']);
    expect(filterStaff(rows, { country: 'all' })).toHaveLength(3);
  });
  it('매장과 이름으로 거릅니다', () => {
    const rows = [row('1', 'a', 'KR'), row('2', 'a', 'KR'), row('3', 'b', 'KR')];
    expect(filterStaff(rows, { store: 'a', q: '직원2' }).map(r => r.user_id)).toEqual(['2']);
  });
  it('매장별로 인원과 교육·코칭 건수를 더하고 아카데미 진행률은 평균을 냅니다', () => {
    const [a] = summarizeStores([row('1', 'a', 'KR', { academy_avg_progress: 40 }), row('2', 'a', 'KR', { academy_avg_progress: 80, manager_coaching: 3 })]);
    expect(a).toMatchObject({ staff: 2, offline_attended: 2, trainer_coaching: 4, manager_coaching: 3, academy_completed: 2, academy_avg_progress: 60 });
  });
  it('아카데미 수치를 볼 권한이 없으면 합계도 비워 둡니다', () => {
    const [a] = summarizeStores([row('1', 'a', 'KR', { academy_completed: null, academy_avg_progress: null, academy_enrolled: null })]);
    expect(a.academy_completed).toBeNull();
    expect(a.academy_avg_progress).toBeNull();
  });
});
