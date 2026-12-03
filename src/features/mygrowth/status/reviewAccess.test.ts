import { describe, expect, it } from 'vitest';
import { accessSummary, accountRoles, type ReviewAccount } from './reviewAccess';

const base: ReviewAccount = { full_name: '검수 직원', email: 'a@draft.invalid', branch_name: '검수 지점', registered_at: '2026-12-03T00:00:00Z', employee: false, manager: false, trainer: false, administrator: false, open: false };

describe('검수 계정 공개 현황', () => {
  it('명단에 있고 실제로 열리는 계정만 공개 계정으로 셉니다', () => {
    const s = accessSummary({ company_members: 10, accounts: [{ ...base, employee: true, open: true }, { ...base, trainer: true, open: true }, base] });
    expect(s).toEqual({ listed: 3, open: 2, blocked: 1, hidden: 8 });
  });
  it('명단 밖 회원은 모두 비공개로 셉니다', () => {
    expect(accessSummary({ company_members: 7, accounts: [] })).toEqual({ listed: 0, open: 0, blocked: 0, hidden: 7 });
  });
  it('서버가 확인한 역할만 표시하고 없으면 역할 미지정으로 표시합니다', () => {
    expect(accountRoles({ ...base, employee: true, manager: true })).toEqual(['스토어매니저', '직원']);
    expect(accountRoles(base)).toEqual(['역할 미지정']);
  });
});
