import { describe, expect, it } from 'vitest';
import { emptyPlanFilters, filterPlanRecords, saveFailureHint } from './planFilters';

const rows = [
  { title: '향 교육', branch_name: '성수', employee_name: '김직원', session_kind: 'education', plan_id: 'p1', body: '비공개 원문' },
  { title: 'Field 실습', branch_name: '성수', employee_name: '이직원', session_kind: 'field_coaching', plan_id: null },
  { title: '스토어매니저 필드 코칭', branch_name: null, employee_name: '김직원', session_kind: 'manager_coaching', plan_id: 'p2' },
];
describe('실행 계획 목록 검색', () => {
  it('기본 조건은 허용된 세 기록을 유지합니다', () => expect(filterPlanRecords(rows, emptyPlanFilters())).toEqual(rows));
  it('종류를 구분합니다', () => expect(filterPlanRecords(rows, { ...emptyPlanFilters(), kind: 'education' })).toEqual([rows[0]]));
  it('작성한 계획만 찾습니다', () => expect(filterPlanRecords(rows, { ...emptyPlanFilters(), written: 'written' })).toEqual([rows[0], rows[2]]));
  it('미작성 계획만 찾습니다', () => expect(filterPlanRecords(rows, { ...emptyPlanFilters(), written: 'missing' })).toEqual([rows[1]]));
  it('제목 직원 지점의 검색어를 함께 적용합니다', () => expect(filterPlanRecords(rows, { ...emptyPlanFilters(), search: ' 김직원  성수 향 ' })).toEqual([rows[0]]));
  it('대소문자를 구분하지 않습니다', () => expect(filterPlanRecords(rows, { ...emptyPlanFilters(), search: 'FIELD' })).toEqual([rows[1]]));
  it('계획 원문을 검색 대상으로 사용하지 않습니다', () => expect(filterPlanRecords(rows, { ...emptyPlanFilters(), search: '비공개 원문' })).toEqual([]));
  it('종류 작성 상태 검색을 모두 결합합니다', () => expect(filterPlanRecords(rows, { search: '성수', kind: 'education', written: 'missing' })).toEqual([]));
  it('입력 목록을 수정하거나 다른 기록을 추가하지 않습니다', () => { const before = structuredClone(rows); filterPlanRecords(rows, { ...emptyPlanFilters(), written: 'missing' }); expect(rows).toEqual(before); expect(filterPlanRecords([], emptyPlanFilters())).toEqual([]); });
});

describe('실행 계획 저장 실패 안내', () => {
  it('서버가 알려 준 한국어 사유는 그대로 보여 줍니다', () => {
    expect(saveFailureHint('현재 소속과 본인 참석을 확인하십시오.')).toBe('현재 소속과 본인 참석을 확인하십시오.');
  });
  it('통신 오류 같은 기술 문구는 다시 시도 안내로 바꿉니다', () => {
    expect(saveFailureHint('TypeError: Failed to fetch')).toBe('연결 상태를 확인한 뒤 다시 시도해 주십시오.');
    expect(saveFailureHint(undefined)).toBe('연결 상태를 확인한 뒤 다시 시도해 주십시오.');
  });
});
