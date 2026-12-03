export interface PlanListRecord {
  title: string;
  branch_name: string | null;
  session_kind: string;
  plan_id: string | null;
  employee_name?: string;
}

export interface PlanFilters {
  search: string;
  kind: string;
  written: 'all' | 'written' | 'missing';
}

export const emptyPlanFilters = (): PlanFilters => ({ search: '', kind: 'all', written: 'all' });

export function filterPlanRecords<T extends PlanListRecord>(records: readonly T[], filters: PlanFilters): T[] {
  const terms = filters.search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return records.filter(row => {
    const text = `${row.title} ${row.branch_name ?? ''} ${row.employee_name ?? ''}`.toLocaleLowerCase();
    return (filters.kind === 'all' || row.session_kind === filters.kind)
      && (filters.written === 'all' || (filters.written === 'written' ? Boolean(row.plan_id) : !row.plan_id))
      && terms.every(term => text.includes(term));
  });
}