import { describe, it, expect } from 'vitest';
import { filterTeamRows, planLabel, teamTotals, type TeamRow } from './teamData';
const r = (o: Partial<TeamRow>): TeamRow => ({ user_id: 'u', full_name: 'a', branch_id: 'b', branch_name: 'b', is_senior: false, courses: 0, courses_completed: 0, avg_progress: 0, offline_targets: 0, offline_attended: 0, field_coaching: 0, manager_coaching: 0, plans_needed: 0, plans_written: 0, followup_needed: 0, can_open: false, ...o });
describe('팀 성장 요약', () => {
  it('실행 계획 대상이 없으면 대상 없음', () => expect(planLabel(r({}))).toBe('대상 없음'));
  it('작성 건수 표시', () => expect(planLabel(r({ plans_needed: 3, plans_written: 1 }))).toBe('1/3건 작성'));
  it('미작성 계획과 후속 확인 합계', () => expect(teamTotals([r({ plans_needed: 3, plans_written: 1, followup_needed: 2, field_coaching: 1 }), r({ plans_needed: 1, plans_written: 1, manager_coaching: 2 })])).toEqual({ people: 2, followup: 2, missingPlans: 2, coaching: 3 }));
  it('미작성 계획이 있는 직원만 선택합니다', () => {
    const rows = [r({ user_id: 'missing', plans_needed: 2, plans_written: 1 }), r({ user_id: 'written', plans_needed: 2, plans_written: 2 }), r({ user_id: 'none' })];
    expect(filterTeamRows(rows, '', 'missing').map(row => row.user_id)).toEqual(['missing']);
  });
  it('후속 확인 건수가 있는 직원만 선택합니다', () => {
    expect(filterTeamRows([r({ user_id: 'pending', followup_needed: 1 }), r({ user_id: 'done' })], '', 'followup').map(row => row.user_id)).toEqual(['pending']);
  });
  it('직원 이름 검색과 상태 조건을 함께 적용하고 권한을 보존합니다', () => {
    const row = r({ full_name: 'Kim 직원', plans_needed: 1, can_open: false });
    expect(filterTeamRows([row, r({ full_name: '다른 직원', plans_needed: 1 })], ' kim ', 'missing')).toEqual([row]);
    expect(filterTeamRows([row], '없는 이름', 'all')).toEqual([]);
    expect(row.can_open).toBe(false);
  });
});
