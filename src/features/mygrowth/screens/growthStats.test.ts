import { describe, expect, it } from 'vitest';
import { hours, pct, planFunnel, planStates, quickPeriod, type Totals } from './growthStats';

const totals = { staff: 12, participants: 10, coached: 9, education_sessions: 4, field_sessions: 10, manager_sessions: 1, education_minutes: 445, field_minutes: 290, manager_minutes: 30, online_minutes: 0, education_targets: 10, education_attended: 8, plans_needed: 11, plans_written: 8, plans_completed: 3, plans_not_completed: 0, plans_pending: 5 } as Totals;

describe('성장 통계 계산', () => {
  it('비율은 정수 백분율이고 분모가 0이면 계산하지 않습니다', () => {
    expect(pct(8, 10)).toBe(80);
    expect(pct(9, 12)).toBe(75);
    expect(pct(0, 0)).toBeNull();
  });
  it('실행 계획 단계는 코칭 참석 → 작성 → 판정 완료 → 이행완료 순이며 판정은 이행완료·미이행만 셉니다', () => {
    const f = planFunnel({ ...totals, plans_not_completed: 2, plans_pending: 3 });
    expect(f.map(s => s.value)).toEqual([11, 8, 5, 3]);
    expect(f.map(s => s.share)).toEqual([100, 73, 45, 27]);
  });
  it('작성 대기는 코칭 참석 건수에서 작성한 계획을 뺀 값입니다', () => {
    const s = planStates(totals);
    expect(s.find(x => x.key === 'unwritten')?.value).toBe(3);
    expect(s.reduce((a, x) => a + x.value, 0)).toBe(totals.plans_needed);
  });
  it('분을 시간으로 바꾸고 빠른 기간을 정합니다', () => {
    expect(hours(445)).toBe(7.4);
    expect(quickPeriod('year', '2026-12-03')).toEqual({ from: '2026-01-01', to: '2026-12-03' });
    expect(quickPeriod('month', '2026-12-03')).toEqual({ from: '2026-12-01', to: '2026-12-03' });
    expect(quickPeriod('quarter', '2026-01-15')).toEqual({ from: '2025-11-01', to: '2026-01-15' });
  });
});
