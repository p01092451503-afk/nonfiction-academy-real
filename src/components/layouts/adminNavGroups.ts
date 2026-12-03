export interface NavGroupLike {
  label: string;
}

/**
 * 관리자 사이드 메뉴 묶음 순서를 결정한다.
 *
 * 본사 한국 교육팀(담당 지정 권한)이 관리자 화면에 들어오면
 * 「마이그로스 관리」 묶음이 다른 관리자 메뉴보다 먼저, 최상단에 보인다.
 * 권한이 없으면 묶음 자체가 나타나지 않는다.
 */
export function buildAdminNavGroups<T extends NavGroupLike>(
  adminGroups: T[],
  growthAdminGroup: T | null,
): T[] {
  if (!growthAdminGroup) return [...adminGroups];
  return [growthAdminGroup, ...adminGroups];
}
