import { describe, expect, it } from 'vitest';
import { emptyTrainingFilters, filterTrainingRecords } from './trainingFilters';

const records = [
  { id: 'education', title: '향수 교육', trainer_name: 'Kim 선임', branch_name: '성수', training_date: '2026-11-15', summary: '비공개 메모' },
  { id: 'field', title: '필드 코칭', trainer_name: 'Park 선임', branch_name: '성수', training_date: '2026-11-18', summary: '' },
  { id: 'manager', title: '스토어매니저 필드 코칭', trainer_name: 'Kim 선임', branch_name: '한남', training_date: '2026-11-19', summary: '' },
];

describe('교육·코칭 목록 검색', () => {
  it('제목·담당자·지점 검색을 공백과 대소문자에 관계없이 결합합니다', () => {
    expect(filterTrainingRecords(records, { ...emptyTrainingFilters(), search: ' KIM 성수 교육 ' }).map(r => r.id)).toEqual(['education']);
  });
  it('시작일과 종료일 당일을 포함하고 지점 조건을 함께 적용합니다', () => {
    expect(filterTrainingRecords(records, { ...emptyTrainingFilters(), branch: '성수', start: '2026-11-15', end: '2026-11-18' }).map(r => r.id)).toEqual(['education', 'field']);
  });
  it('시작일만 또는 종료일만 입력해도 기간을 제한합니다', () => {
    expect(filterTrainingRecords(records, { ...emptyTrainingFilters(), start: '2026-11-19' }).map(r => r.id)).toEqual(['manager']);
    expect(filterTrainingRecords(records, { ...emptyTrainingFilters(), end: '2026-11-15' }).map(r => r.id)).toEqual(['education']);
  });
  it('종료일이 앞서면 결과를 반환하지 않습니다', () => {
    expect(filterTrainingRecords(records, { ...emptyTrainingFilters(), start: '2026-11-18', end: '2026-11-15' })).toEqual([]);
  });
  it('원문을 검색하지 않고 허용된 원본 목록만 그대로 반환합니다', () => {
    expect(filterTrainingRecords(records, { ...emptyTrainingFilters(), search: '비공개' })).toEqual([]);
    const scoped = [records[0]];
    expect(filterTrainingRecords(scoped, emptyTrainingFilters())).toEqual(scoped);
    expect(filterTrainingRecords(scoped, { ...emptyTrainingFilters(), branch: '한남' })).toEqual([]);
    expect(records).toHaveLength(3);
  });
  it('조건 초기화로 같은 원본 목록을 복구합니다', () => {
    expect(filterTrainingRecords(records, { ...emptyTrainingFilters(), search: '없는 기록' })).toEqual([]);
    expect(filterTrainingRecords(records, emptyTrainingFilters())).toEqual(records);
  });
});