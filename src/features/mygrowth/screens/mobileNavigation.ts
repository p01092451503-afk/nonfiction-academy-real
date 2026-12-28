export type GrowthSection = 'home' | 'learning' | 'coaching' | 'feedback';
// Bottom menu follows the customer mockup: 코칭 = trainer field coaching, 피드백 = store-manager field coaching.
export const growthDestinations: Record<GrowthSection, string> = {
  home: '/my-growth', learning: '/dashboard/courses',
  coaching: '/my-growth/coaching?type=field', feedback: '/my-growth/manager-coaching?type=manager',
};
export function listReturnPath(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback;
  return ['/dashboard/courses', '/my-growth/coaching', '/my-growth/manager-coaching', '/my-growth/followup'].includes(value.split('?')[0]) && !value.includes('#') ? value : fallback;
}
/** Menu item to highlight for a coaching or learning record. */
export function recordSection(recordType: string): GrowthSection {
  return recordType === 'manager_coaching' ? 'feedback' : recordType.endsWith('_coaching') ? 'coaching' : 'learning';
}
export function growthSection(path: string, section?: unknown): GrowthSection {
  if (path.startsWith('/my-growth/detail/')) {
    if (section === 'followup') return 'coaching';
    if (['learning', 'coaching', 'feedback'].includes(String(section))) return section as GrowthSection;
  }
  if (path.startsWith('/dashboard/courses') || path.startsWith('/student/courses') || path.startsWith('/my-growth/learning')) return 'learning';
  if (path.startsWith('/my-growth/manager-coaching')) return 'feedback';
  if (path.startsWith('/my-growth/coaching') || path.startsWith('/my-growth/followup')) return 'coaching';
  return 'home';
}
