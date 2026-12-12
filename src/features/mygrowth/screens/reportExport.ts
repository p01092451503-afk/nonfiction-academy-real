import * as XLSX from 'xlsx';
import type { z } from 'zod';
import type { reportRowSchema } from './timeReport';

type ReportRow = z.infer<typeof reportRowSchema>;
/** 비공개 시간이 섞인 줄에만 적는 표시. 해당 없는 줄은 빈칸으로 둔다 (TRUE/FALSE 대신 읽기 쉬운 글). */
export const HIDDEN_MARK = '일부 비공개';
export function buildReportWorkbook(rows: ReportRow[], headers: string[], metadata: (string | number)[][]) {
  const workbook = XLSX.utils.book_new();
  const values = rows.map(row => [row.scope_label, row.people, row.online_minutes, row.offline_minutes, row.field_minutes, row.manager_hidden ? null : row.manager_minutes, row.manager_hidden ? HIDDEN_MARK : null]);
  const sheet = XLSX.utils.aoa_to_sheet([headers, ...values]);
  sheet['!cols'] = headers.map((_, i) => ({ wch: i === 0 ? 30 : 20 }));
  XLSX.utils.book_append_sheet(workbook, sheet, '보고서');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(metadata), '조회 기준');
  return workbook;
}