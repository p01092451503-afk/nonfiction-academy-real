export function materialArea(path: string) {
  if (path.startsWith('/trainer/my-growth/')) return '/trainer/my-growth';
  return path.startsWith('/admin/my-growth/') ? '/admin/my-growth' : '/my-growth';
}

export function materialReturnPath(path: string) {
  const area = materialArea(path);
  return area === '/my-growth' ? '/dashboard/courses' : `${area}/materials`;
}