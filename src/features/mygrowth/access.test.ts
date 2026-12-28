import { describe, expect, it } from 'vitest';
import { trainerKeepsLearnerSwitch, canAccessMyGrowth, existingHome, growthLanding, usesAdminShell, showsRoleSwitch } from './access';

describe('마이그로스 접근 경계', () => {
  const approved = { enabled: true, verifiedUserId: 'reviewer', serverConfirmedReviewer: true };
  it('서버가 확인한 검수 계정만 허용합니다', () => expect(canAccessMyGrowth(approved)).toBe(true));
  it('서버 명단에 없는 계정은 관리자여도 거부합니다', () => expect(canAccessMyGrowth({ ...approved, serverConfirmedReviewer: false })).toBe(false));
  it('로그인하지 않은 요청을 거부합니다', () => expect(canAccessMyGrowth({ ...approved, verifiedUserId: null })).toBe(false));
  it('공개 중지 상태는 검수 계정도 거부합니다', () => expect(canAccessMyGrowth({ ...approved, enabled: false })).toBe(false));
  it.each([['student','/student'],['teacher','/teacher'],['admin','/admin'],['super_admin','/admin']])('%s의 기존 시작 주소를 유지합니다', (role, home) => expect(existingHome([role])).toBe(home));
  it('관리자 권한이 있는 트레이너는 관리자 화면에 마이그로스를 합쳐 봅니다', () => { expect(usesAdminShell(['admin', 'student'], true)).toBe(true); expect(usesAdminShell(['super_admin'], true)).toBe(true); });
  it('관리자 권한이 없는 트레이너에게 관리자 화면을 열지 않습니다', () => expect(usesAdminShell(['student'], true)).toBe(false));
  it('트레이너가 아닌 관리자에게 마이그로스 메뉴를 합치지 않습니다', () => { expect(usesAdminShell(['admin'], false)).toBe(false); expect(usesAdminShell(null, true)).toBe(false); });
  it('관리자 권한이 있는 트레이너는 로그인 뒤 기존 관리자 화면에서 시작합니다', () => expect(growthLanding(['admin', 'student'], { trainer: true })).toBe('/admin'));
  it('관리자 권한이 없는 트레이너는 로그인 뒤 관리자 화면으로 보내지 않습니다', () => expect(growthLanding(['student'], { trainer: true })).toBe('/trainer/my-growth/workspace/training'));
  it('스토어매니저는 담당 직원 화면에서 시작합니다', () => expect(growthLanding(['student'], { manager: true })).toBe('/my-growth/workspace/staff'));
  it('직원과 담당자 확인 실패는 담당 업무를 열지 않습니다', () => { expect(growthLanding(['student'], { manager: false })).toBe('/my-growth'); expect(growthLanding(['student'], undefined)).toBe('/my-growth'); });
  it('2026-12-08 검수: 시작 화면은 관리자·트레이너 → 트레이너 My Growth 대시보드, 스토어매니저 → 매니저 화면, 그 외 직원 → 직원 My Growth 대시보드입니다', () => {
    expect(growthLanding(['admin', 'student'], { trainer: true, can_appoint: true })).toBe('/admin/my-growth/stats');
    expect(growthLanding(['student'], { trainer: true, can_appoint: true })).toBe('/trainer/my-growth/stats');
    expect(growthLanding(['admin', 'student'], { administrator: true, can_appoint: true })).toBe('/admin/my-growth/stats');
    expect(growthLanding(['student'], { manager: true })).toBe('/my-growth/workspace/staff');
    expect(growthLanding(['student'], {})).toBe('/my-growth');
    // 서버가 My Growth 러닝리더로 확인하지 않은 기존 러닝 리더 권한만으로는 직원 화면에서 시작합니다.
    expect(growthLanding(['student', 'teacher'], {})).toBe('/my-growth');
  });
});

describe('관리자 권한이 없는 트레이너의 학습 화면 경로', () => {
  it('관리자 권한이 없는 트레이너는 역할 전환을 유지합니다', () => expect(trainerKeepsLearnerSwitch(['student'], { trainer: true })).toBe(true));
  it('관리자 권한이 있는 트레이너는 기존 관리자 역할 전환을 씁니다', () => expect(trainerKeepsLearnerSwitch(['admin', 'student'], { trainer: true })).toBe(false));
  it('직원과 스토어매니저에게는 역할 전환을 만들지 않습니다', () => {
    expect(trainerKeepsLearnerSwitch(['student'], { trainer: false })).toBe(false);
    expect(trainerKeepsLearnerSwitch(['student'], undefined)).toBe(false);
  });
});

describe('러닝리더 시작 화면과 역할 전환(2026-12-22 회신)', () => {
  it('러닝리더는 러닝리더 화면에서 시작하고, 스토어매니저를 겸해도 같습니다', () => {
    expect(growthLanding(['student', 'teacher'], { learning_leader: true })).toBe('/my-growth');
    expect(growthLanding(['student', 'teacher'], { learning_leader: true, manager: true })).toBe('/my-growth');
    expect(growthLanding(['student'], { manager: true })).toBe('/my-growth/workspace/staff');
  });
  it('역할 전환은 관리자만 남기고, My Growth 러닝리더에게는 없습니다', () => {
    expect(showsRoleSwitch({ admin: true, teacher: false, growthLeader: false })).toBe(true);
    expect(showsRoleSwitch({ admin: false, teacher: false, growthLeader: false })).toBe(false);
    expect(showsRoleSwitch({ admin: false, teacher: true, growthLeader: true })).toBe(false);
    expect(showsRoleSwitch({ admin: false, teacher: true, growthLeader: false })).toBe(true);
  });
});
