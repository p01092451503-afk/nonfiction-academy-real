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
export function growthLanding(roles: readonly string[] | null | undefined, caps: { trainer?: boolean; administrator?: boolean; manager?: boolean; can_appoint?: boolean; learning_leader?: boolean } | undefined): string {
  // 2026-12-08 검수 E2: 관리자·트레이너 → 트레이너 My Growth 대시보드(현재는 코칭 통계 화면), 스토어매니저 → 매니저 화면, 그 외 직원 → 직원 My Growth 대시보드.
  if (caps?.trainer === true) {
    const adminShell = usesAdminShell(roles, true);
    // 통계 화면은 담당자 지정 권한이 확인된 계정에만 열리므로, 없으면 이전과 같은 화면에서 시작한다.
    if (caps.can_appoint === true) return adminShell ? '/admin/my-growth/stats' : '/trainer/my-growth/stats';
    return adminShell ? '/admin' : '/trainer/my-growth/workspace/training';
  }
  if (caps?.administrator === true) return caps.can_appoint === true ? '/admin/my-growth/stats' : '/admin/my-growth/status';
  // 2026-12-22 고객 회신 1번: 러닝리더는 러닝리더 화면(My Growth 대시보드)에서 시작합니다. 스토어매니저를 겸해도 같습니다.
  if (caps?.learning_leader === true) return '/my-growth';
  if (caps?.manager === true) return '/my-growth/workspace/staff';
  return existingHome(roles ?? []) === '/admin' ? '/admin' : '/my-growth';
}

/**
 * 2026-12-20: 아카데미 관리자 권한이 없는 트레이너에게도 학습 화면으로 가는 역할 전환을 남깁니다.
 * 「관리자만 유지」가 아카데미 관리자만인지 트레이너 전체인지 고객 확인 전까지의 임시 유지입니다(.lovable/decisions.md 7번).
 * 화면 표시만 정하며 권한을 주지 않습니다. 서버가 확인한 트레이너 여부(caps.trainer)만 봅니다.
 */
export function trainerKeepsLearnerSwitch(roles: readonly string[] | null | undefined, caps: { trainer?: boolean } | undefined): boolean {
  const admin = (roles ?? []).some((r) => r === 'admin' || r === 'super_admin');
  return !admin && caps?.trainer === true;
}

/**
 * 역할 전환 버튼(2026-12-22 고객 회신 2번): 관리자의 트레이너↔학습자 전환만 남깁니다.
 * My Growth 가 열린 러닝리더는 러닝리더 메뉴가 있으므로 전환이 없습니다.
 * 아직 My Growth 가 열리지 않은 기존 러닝 리더는 두 화면을 오갈 다른 길이 없어 유지합니다(.lovable/decisions.md).
 */
export function showsRoleSwitch(input: { admin: boolean; teacher: boolean; growthLeader: boolean }): boolean {
  if (input.admin) return true;
  return input.teacher && !input.growthLeader;
}
