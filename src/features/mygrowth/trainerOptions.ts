/** Trainers selectable per branch: branch-based trainers from the directory plus trainers appointed to several branches. */
export type TrainerOption = { user_id: string; full_name: string; branch_id: string; branch_name: string };
type DirectoryRow = TrainerOption & { is_trainer: boolean };

export function mergeTrainers(directory: DirectoryRow[], appointed: TrainerOption[]): TrainerOption[] {
  const seen = new Map<string, TrainerOption>();
  for (const row of [...directory.filter(r => r.is_trainer), ...appointed]) {
    const key = `${row.user_id}:${row.branch_id}`;
    if (!seen.has(key)) seen.set(key, { user_id: row.user_id, full_name: row.full_name, branch_id: row.branch_id, branch_name: row.branch_name });
  }
  return [...seen.values()];
}

/** Follow-up outcomes a judge may choose now; earlier records may still carry the retired middle step. */
export const FOLLOWUP_CHOICES = ['completed', 'not_completed'] as const;
export const isFollowupChoice = (v: string): v is typeof FOLLOWUP_CHOICES[number] => (FOLLOWUP_CHOICES as readonly string[]).includes(v);
