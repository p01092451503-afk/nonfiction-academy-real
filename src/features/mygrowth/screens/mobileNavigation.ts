export type GrowthSection = 'home' | 'learning' | 'coaching' | 'followup';
export const growthDestinations: Record<GrowthSection, string> = {
  home: '/student', learning: '/dashboard/courses',
  coaching: '/my-growth/coaching?type=both', followup: '/my-growth/followup',
};
export function listReturnPath(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback;
  return ['/dashboard/courses', '/my-growth/coaching', '/my-growth/manager-coaching', '/my-growth/followup'].includes(value.split('?')[0]) && !value.includes('#') ? value : fallback;
}
export function growthSection(path: string, section?: unknown): GrowthSection {
  if (path.startsWith('/my-growth/detail/') && ['learning', 'coaching', 'followup'].includes(String(section))) return section as GrowthSection;
  if (path.startsWith('/dashboard/courses') || path.startsWith('/student/courses') || path.startsWith('/my-growth/learning')) return 'learning';
  if (path.startsWith('/my-growth/followup')) return 'followup';
  if (path.startsWith('/my-growth/coaching') || path.startsWith('/my-growth/manager-coaching')) return 'coaching';
  return 'home';
}