import { describe, expect, it } from 'vitest';
import { acceptsFile, applyCommon, blankRow, draftFrom, draftProblem, savePayload, weekSpan } from './guide';
import { validateUpload } from '../../../../supabase/functions/mygrowth-ll-files/format';

const course = { id: '11111111-1111-1111-1111-111111111111', title: '향수 기초' };
const rows = [
  { ...blankRow(), weeks: [3, 2], tasks: ['roleplay' as const, 'other' as const], other_task: ' 매장 실습 ', courses: [course] },
  { ...blankRow(), weeks: [4, 5], learning_type: 'review' as const },
];

describe('주차별 콘텐츠(검수본 42쪽)', () => {
  it('공통 적용을 켜면 첫 행의 과제·E-learning 이 다른 행에도 들어갑니다', () => {
    const [, second] = applyCommon(rows, true);
    expect(second).toMatchObject({ weeks: [4, 5], tasks: ['roleplay', 'other'], other_task: ' 매장 실습 ', learning_type: 'new', courses: [course] });
    expect(applyCommon(rows, false)[1]).toMatchObject({ tasks: [], learning_type: 'review', courses: [] });
  });
  it('주차는 「2~3」처럼 묶어 보여 줍니다', () => {
    expect(weekSpan([3, 2])).toBe('2~3');
    expect(weekSpan([1, 3])).toBe('1, 3');
  });
  it('Product·Main Topic·주차가 필요하고, 「기타」 과제는 직접 적어야 합니다', () => {
    const draft = { ...draftFrom(undefined, '2026-12-28'), product: '향수', mainTopic: '주제', rows };
    expect(draftProblem(draft)).toBeNull();
    expect(draftProblem({ ...draft, product: ' ' })).toBe('product');
    expect(draftProblem({ ...draft, rows: [blankRow()] })).toBe('weeks');
    expect(draftProblem({ ...draft, rows: [{ ...blankRow(), weeks: [1], tasks: ['other'] }] })).toBe('other');
  });
  it('대상 국가를 고르지 않으면 전체 국가로 저장합니다', () => {
    const payload = savePayload({ ...draftFrom(undefined, '2026-12-28'), product: ' 향수 ', mainTopic: '주제', rows });
    expect(payload).toMatchObject({ _year: 2026, _month: 12, _country: null, _product: '향수' });
    expect(payload._rows[0]).toEqual({ weeks: [2, 3], comments: '', tasks: ['roleplay', 'other'], other_task: '매장 실습', learning_type: 'new', course_ids: [course.id] });
  });
  it('관련 자료는 문서·PDF·이미지만, 실제 내용이 확장자와 맞을 때 받습니다', () => {
    expect(acceptsFile('교육.pdf', 10)).toBe(true);
    expect(acceptsFile('run.exe', 10)).toBe(false);
    expect(acceptsFile('큰.pdf', 50 * 1024 * 1024 + 1)).toBe(false);
    expect(validateUpload('a.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('png');
    expect(validateUpload('a.jpg', new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpg');
    expect(() => validateUpload('a.png', new TextEncoder().encode('<script>'))).toThrow();
    expect(() => validateUpload('a.pdf', new TextEncoder().encode('MZ....'))).toThrow();
  });
});
