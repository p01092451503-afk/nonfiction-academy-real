import { describe, expect, it } from 'vitest';
import { FEATURES, summarize } from './progressData';
describe('개발 현황 요약', () => {
  it('원래 20개 중 현재 범위 17개·제외 3개·완료 16개·일부 1개', () => { const s = summarize(); expect([s.originalTotal, s.total, s.excluded, s.done, s.partial, s.waiting]).toEqual([20, 17, 3, 16, 1, 0]); });
  it('현재 범위 기준 완료율 97.1%, 남은 비율 2.9%', () => { const s = summarize(); expect(s.rate).toBe(97.1); expect(s.remaining).toBe(2.9); });
  it('일부 완료는 0.5점으로 계산', () => { expect(summarize([{ ...FEATURES[19] }]).rate).toBe(50); });
  it('당장 하지 않는 외부 성과·이관·번역은 완료율에서 제외합니다', () => {
    expect(FEATURES.filter(f => f.status === 'excluded').map(f => f.no)).toEqual(['17', '18', '19']);
    expect(summarize(FEATURES.filter(f => f.status === 'excluded')).total).toBe(0);
  });
});
import { ROLE_FLOWS, flowSummary } from './progressData';
describe('역할별 교육 흐름 현황', () => {
  it('다섯 역할 모두 존재', () => { expect(ROLE_FLOWS.map(r => r.role)).toEqual(['트레이너(트레이너)', '스토어매니저', '직원(본사·매장)', '러닝 리더', '관리자']); });
  it('직원 흐름 첫 단계는 온라인 학습 기록 연결', () => { expect(ROLE_FLOWS[2].steps[0].label).toBe('온라인 학습 기록 연결'); });
  it('스토어매니저 흐름: 스토어매니저 필드 코칭은 완료 100%', () => { const s = flowSummary(ROLE_FLOWS[1]); expect(s.steps[1].rate).toBe(100); });
  it('모든 단계 기능 번호가 현재 범위 기능과 연결', () => { ROLE_FLOWS.forEach(r => r.steps.forEach(st => expect(flowSummary(r).steps.find(x => x.label === st.label)?.items.length).toBe(st.features.filter(n => FEATURES.some(f => f.no === n && f.status !== 'excluded')).length))); });
});

import { DECISIONS, FEATURES as ALL } from './progressData';
describe('고객 결정 안건', () => {
  it('안건은 10개이고 관련 기능 번호는 모두 실제 기능입니다', () => {
    expect(DECISIONS).toHaveLength(10);
    for (const d of DECISIONS) for (const n of d.features) expect(ALL.some(f => f.no === n)).toBe(true);
  });
});
