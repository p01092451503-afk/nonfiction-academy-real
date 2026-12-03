export interface TrainingListRecord {
  id: string;
  title: string;
  trainer_name: string;
  branch_name: string;
  training_date: string;
}

export interface TrainingListFilters {
  search: string;
  branch: string;
  start: string;
  end: string;
}

export const emptyTrainingFilters = (): TrainingListFilters => ({ search: '', branch: '', start: '', end: '' });

export function filterTrainingRecords<T extends TrainingListRecord>(records: readonly T[], filters: TrainingListFilters): T[] {
  if (filters.start && filters.end && filters.end < filters.start) return [];
  const terms = filters.search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return records.filter(record => {
    const date = record.training_date.slice(0, 10);
    const text = `${record.title} ${record.trainer_name} ${record.branch_name}`.toLocaleLowerCase();
    return (!filters.branch || record.branch_name === filters.branch)
      && (!filters.start || date >= filters.start)
      && (!filters.end || date <= filters.end)
      && terms.every(term => text.includes(term));
  });
}