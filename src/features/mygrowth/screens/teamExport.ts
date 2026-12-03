import * as XLSX from 'xlsx';
import type { TeamRow } from './teamData';

export function buildTeamWorkbook(rows: TeamRow[], headers: string[], metadata: (string | number)[][], includeManager: boolean) {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows.map(row => [row.full_name, row.branch_name,
    row.courses, row.courses_completed, row.offline_targets, row.offline_attended,
    row.field_coaching, includeManager ? row.manager_coaching : null, row.plans_needed, row.plans_written,
    Math.max(0, row.plans_needed - row.plans_written), row.followup_needed])]);
  sheet['!cols'] = headers.map((_, index) => ({ wch: index < 2 ? 28 : 20 }));
  XLSX.utils.book_append_sheet(workbook, sheet, '팀 성장 현황');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(metadata), '조회 기준');
  return workbook;
}