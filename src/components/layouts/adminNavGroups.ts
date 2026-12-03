export interface NavGroupLike<I = unknown> {
  label: string;
  items: I[];
}

/** 마이그로스 메뉴 한 개와 그 메뉴가 들어갈 기존 관리자 묶음 이름. */
export interface GrowthPlacement<I = unknown> {
  group: string;
  item: I;
}

/** 들어갈 묶음을 찾지 못한 마이그로스 메뉴가 사라지지 않도록 모아 두는 묶음. */
export const GROWTH_FALLBACK_GROUP = "마이그로스 관리";

/**
 * 관리자 사이드 메뉴 묶음을 만든다.
 *
 * 마이그로스 메뉴는 별도 묶음으로 얹지 않고 기존 관리자 묶음
 * (인사이트, 회원·조직, 콘텐츠, 학습 운영, 커뮤니케이션, 시스템) 안에
 * 기존 메뉴 뒤에 이어 붙인다. 기존 묶음의 순서와 기존 메뉴는 그대로 둔다.
 * 마이그로스 메뉴가 없으면(null·빈 목록) 기존 관리자 메뉴만 돌려준다.
 * 화면 구성만 정하며 권한을 주지 않는다.
 */
export function buildAdminNavGroups<I, T extends NavGroupLike<I>>(
  adminGroups: T[],
  growthItems: GrowthPlacement<I>[] | null,
): T[] {
  if (!growthItems || growthItems.length === 0) return [...adminGroups];
  const known = new Set(adminGroups.map((g) => g.label));
  const merged = adminGroups.map((g) => ({
    ...g,
    items: [...g.items, ...growthItems.filter((p) => p.group === g.label).map((p) => p.item)],
  }));
  const rest = growthItems.filter((p) => !known.has(p.group)).map((p) => p.item);
  return rest.length ? [...merged, { label: GROWTH_FALLBACK_GROUP, items: rest } as T] : merged;
}
