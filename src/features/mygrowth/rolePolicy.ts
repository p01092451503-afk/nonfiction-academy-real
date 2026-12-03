export type GrowthCapabilities = { can_appoint: boolean; trainer: boolean; manager: boolean; can_educate: boolean; administrator?: boolean; learning_leader?: boolean; employee?: boolean };
export type GrowthWork = 'can_appoint' | 'can_educate' | 'manager' | 'plans' | 'team' | 'administrator' | 'trainer';

// Server-confirmed capabilities only. The chosen view never grants record access.
export function canOpenGrowthWork(c: Partial<GrowthCapabilities> | undefined, kind: GrowthWork): boolean {
  if (!c) return false;
  if (kind === 'can_educate') return (c.trainer === true || c.administrator === true) && c.can_educate === true;
  if (kind === 'plans' || kind === 'manager') return c.manager === true || c.administrator === true;
  if (kind === 'team') return c.manager === true || c.can_appoint === true;
  return c[kind] === true;
}

export function growthWorkItems(c: Partial<GrowthCapabilities> | undefined) {
  if (!c) return [];
  return [
    ...(c.manager || c.administrator ? ['staff', 'team', 'plans', 'manager-coaching'] : []),
    ...(canOpenGrowthWork(c, 'can_educate') ? ['training', 'visit-coaching'] : []),
    ...(c.can_appoint ? ['assignments', 'team', 'courses', 'instructors', 'materials', 'status'] : []),
    'reports',
  ].filter((item, index, items) => items.indexOf(item) === index);
}