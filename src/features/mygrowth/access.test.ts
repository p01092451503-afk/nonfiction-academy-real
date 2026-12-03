import { describe, expect, it } from 'vitest';
import { canAccessMyGrowth, existingHome, usesAdminShell } from './access';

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
});
