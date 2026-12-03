import { describe, expect, it } from 'vitest';
import { growthNotificationPath } from './notifications';
describe('역할별 알림 이동', () => {
  it('본사 관리자는 학습자 업무로 넘어가지 않습니다', () => {
    expect(growthNotificationPath('/my-growth/workspace/plans', 'plan', true)).toBe('/admin/my-growth/workspace/team');
  });
  it('스토어매니저는 본인 담당 업무를 유지합니다', () => {
    expect(growthNotificationPath('/my-growth/workspace/plans', 'plan', false)).toBe('/my-growth/workspace/plans');
  });
  it('기존 알림은 바꾸지 않습니다', () => {
    expect(growthNotificationPath('/student/courses/1', null, true)).toBe('/student/courses/1');
  });
});