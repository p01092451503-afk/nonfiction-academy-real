/** Preserve the current role shell when following an event notification. */
export function growthNotificationPath(path: string, event: string | null, admin: boolean) {
  if (!event || !admin) return path;
  return event === 'plan' ? '/admin/my-growth/workspace/team' : path;
}