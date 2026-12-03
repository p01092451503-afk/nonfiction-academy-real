import type { GrowthCapabilities } from './rolePolicy';

/** 기존 관리자 메뉴 안에서 온라인 「강의/평가 관리」와 구분되는 마이그로스 과정 메뉴 이름. */
export const OFFLINE_COURSE_MENU_LABEL = '오프라인 교육 과정 관리';

export function managementRoot(path: string) {
  return path.startsWith('/trainer/my-growth') ? '/trainer/my-growth' : '/admin/my-growth';
}

export function growthRoleViews(c: Partial<GrowthCapabilities> | undefined, roles: string[]) {
  if (!c) return [];
  return [
    { key: 'employee', label: '직원', path: '/student', allowed: c.employee === true },
    { key: 'store_manager', label: '스토어매니저', path: '/my-growth/workspace/staff', allowed: c.manager === true },
    { key: 'learning_leader', label: '러닝 리더', path: '/teacher', allowed: c.learning_leader === true && roles.includes('teacher') },
    { key: 'trainer', label: '트레이너', path: '/trainer/my-growth/workspace/training', allowed: c.trainer === true },
    { key: 'admin', label: '관리자', path: '/admin/my-growth/status', allowed: c.administrator === true && roles.some(r => r === 'admin' || r === 'super_admin') },
  ].filter(r => r.allowed);
}