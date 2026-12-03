import { describe, expect, it } from 'vitest';
import { listReturnPath, growthSection } from './mobileNavigation';
describe('학습자 화면 이동', () => {
  it('목록 조건을 유지합니다', () => {
    const path = '/my-growth/coaching?type=both&year=2026&tab=manager_coaching&status=followup';
    expect(listReturnPath(path, '/student')).toBe(path);
  });
  it('외부와 관리자 주소로 복귀하지 않습니다', () => {
    for (const path of ['https://example.com', '//example.com', '/admin/users', '/my-growth/coaching/other']) expect(listReturnPath(path, '/my-growth/coaching')).toBe('/my-growth/coaching');
  });
  it('후속 확인에서 연 상세의 메뉴를 유지합니다', () => {
    expect(growthSection('/my-growth/detail/attendance%3A1', 'followup')).toBe('followup');
  });
});