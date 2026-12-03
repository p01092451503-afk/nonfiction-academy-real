import { describe, expect, it } from 'vitest';
import { materialArea, materialReturnPath } from './materialNavigation';

describe('교육자료 역할별 이동', () => {
  it('본사 자료 내려받기는 관리자 영역을 유지합니다', () => {
    expect(materialArea('/admin/my-growth/workspace/training')).toBe('/admin/my-growth');
    expect(materialReturnPath('/admin/my-growth/material-download/123')).toBe('/admin/my-growth/materials');
  });
  it('직원 자료 내려받기는 본인 학습 목록으로 복귀합니다', () => {
    expect(materialArea('/my-growth/detail/123')).toBe('/my-growth');
    expect(materialReturnPath('/my-growth/material-download/123')).toBe('/dashboard/courses');
  });
});