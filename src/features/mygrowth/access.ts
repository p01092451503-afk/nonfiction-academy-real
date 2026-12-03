/**
 * The gate opens only for a signed-in user that the server itself confirms is on
 * the protected reviewer registry. The registry can only be written with the
 * service role, so browser settings and existing admin roles never open it.
 */
// 고객사 검수 단계: 켜져 있어도 서버가 확인한 검수 명단 계정에만 열린다. 전체를 닫으려면 false.
export const MY_GROWTH_ENABLED = true;

export function canAccessMyGrowth(input: {
  enabled: boolean;
  verifiedUserId: string | null;
  serverConfirmedReviewer: boolean;
}): boolean {
  return input.enabled && input.verifiedUserId !== null && input.serverConfirmedReviewer === true;
}

export function existingHome(roles: readonly string[]): string {
  if (roles.includes('admin') || roles.includes('super_admin')) return '/admin';
  if (roles.includes('teacher')) return '/teacher';
  return '/student';
}

/**
 * 트레이너가 기존 관리자 권한도 가진 경우에만 관리자 화면 안에 마이그로스를 합쳐 보여 준다.
 * 화면 구성만 정하며 권한을 주지 않는다. 관리자 자료는 기존 관리자 권한이, 마이그로스 자료는 서버 범위가 지킨다.
 */
export function usesAdminShell(roles: readonly string[] | null | undefined, serverConfirmedEducationTeam: boolean): boolean {
  return serverConfirmedEducationTeam === true && existingHome(roles ?? []) === '/admin';
}

/**
 * 로그인 직후 검수 계정이 처음 보는 화면. 관리자 권한도 가진 트레이너는 마이그로스가 합쳐진 기존 관리자 화면에서 시작한다.
 * 이동할 주소만 정하며, 각 화면의 접근은 기존 관리자 권한과 서버 범위가 따로 지킨다.
 */
export function growthLanding(roles: readonly string[] | null | undefined, caps: { trainer?: boolean; administrator?: boolean; manager?: boolean } | undefined): string {
  if (caps?.trainer === true) return usesAdminShell(roles, true) ? '/admin' : '/trainer/my-growth/workspace/training';
  if (caps?.administrator === true) return '/admin/my-growth/status';
  if (caps?.manager === true) return '/my-growth/workspace/staff';
  return existingHome(roles ?? []) === '/admin' ? '/admin' : '/my-growth';
}

/** Display preference belongs to this signed-in account, never to a previous login. */
export function managerDisplayMode(userId: string | undefined, selection: { userId: string; mode: 'manager' | 'learner' } | undefined, pathname: string): 'manager' | 'learner' {
  if (pathname.startsWith('/my-growth/workspace/')) return 'manager';
  return userId && selection?.userId === userId ? selection.mode : 'manager';
}
