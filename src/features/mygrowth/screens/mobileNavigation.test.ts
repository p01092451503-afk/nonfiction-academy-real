import { describe, expect, it } from 'vitest';
import { listReturnPath, growthSection, growthDestinations, recordSection } from './mobileNavigation';
describe('학습자 화면 이동', () => {
  it('목록 조건을 유지합니다', () => {
    const path = '/my-growth/coaching?type=both&year=2026&tab=manager_coaching&status=followup';
    expect(listReturnPath(path, '/student')).toBe(path);
  });
  it('외부와 관리자 주소로 복귀하지 않습니다', () => {
    for (const path of ['https://example.com', '//example.com', '/admin/users', '/my-growth/coaching/other']) expect(listReturnPath(path, '/my-growth/coaching')).toBe('/my-growth/coaching');
  });
  it('하단 메뉴는 홈·학습·코칭·피드백 네 가지입니다', () => {
    expect(Object.keys(growthDestinations)).toEqual(['home', 'learning', 'coaching', 'feedback']);
  });
  it('피드백은 스토어매니저 필드 코칭을, 코칭은 트레이너 필드 코칭을 엽니다', () => {
    expect(growthDestinations.feedback).toBe('/my-growth/manager-coaching?type=manager');
    expect(growthDestinations.coaching).toBe('/my-growth/coaching?type=field');
    expect(growthSection('/my-growth/manager-coaching')).toBe('feedback');
    expect(growthSection('/my-growth/coaching')).toBe('coaching');
  });
  it('상세 화면에서도 들어온 메뉴를 유지합니다', () => {
    expect(growthSection('/my-growth/detail/attendance%3A1', recordSection('manager_coaching'))).toBe('feedback');
    expect(growthSection('/my-growth/detail/attendance%3A1', recordSection('field_coaching'))).toBe('coaching');
    expect(growthSection('/my-growth/detail/attendance%3A1', recordSection('offline_training'))).toBe('learning');
  });
  it('후속 확인 화면은 코칭 메뉴에 속합니다', () => {
    expect(growthSection('/my-growth/followup')).toBe('coaching');
    expect(growthSection('/my-growth/detail/attendance%3A1', 'followup')).toBe('coaching');
  });
});
