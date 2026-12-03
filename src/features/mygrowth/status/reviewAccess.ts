import { z } from 'zod';

export const reviewAccountSchema = z.object({
  full_name: z.string(), email: z.string(), branch_name: z.string().nullable(), registered_at: z.string(),
  employee: z.boolean(), manager: z.boolean(), trainer: z.boolean(), administrator: z.boolean(), open: z.boolean(),
});
export const reviewAccessSchema = z.object({ company_members: z.number().int().nonnegative(), accounts: z.array(reviewAccountSchema) });
export type ReviewAccount = z.infer<typeof reviewAccountSchema>;
export type ReviewAccess = z.infer<typeof reviewAccessSchema>;

/** 서버가 확인한 역할만 표시한다. 역할이 하나도 없으면 명단에 있어도 화면은 열리지 않는다. */
export function accountRoles(a: ReviewAccount): string[] {
  const roles = [a.administrator && '관리자', a.trainer && '트레이너 · 본사 교육팀', a.manager && '스토어매니저', a.employee && '직원'].filter(Boolean) as string[];
  return roles.length ? roles : ['역할 미지정'];
}

/** 공개 계정은 명단에 있고 실제로 열리는 계정만 센다. 나머지 회원은 모두 비공개다. */
export function accessSummary(data: ReviewAccess) {
  const open = data.accounts.filter(a => a.open).length;
  return { listed: data.accounts.length, open, blocked: data.accounts.length - open, hidden: Math.max(data.company_members - open, 0) };
}
