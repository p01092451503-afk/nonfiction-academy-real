import * as XLSX from 'xlsx';
import { z } from 'zod';

export const attendanceSchema = z.object({
  version: z.number().int().nonnegative(), updated_at: z.string().nullable(),
  people: z.array(z.object({ user_id: z.string().uuid(), full_name: z.string(), status: z.enum(['pending', 'attended', 'absent']) })),
  history: z.array(z.object({ version: z.number(), changed_at: z.string(), changed_by: z.string(), attended_count: z.number() })),
});
export type AttendanceData = z.infer<typeof attendanceSchema>;
export interface AttendanceExportLabels {
  roster: string; history: string; criteria: string; name: string; status: string;
  pending: string; attended: string; absent: string; version: string; changedAt: string;
  changedBy: string; attendedCount: string;
}

/** 변경 시각은 한국 시간으로 읽기 쉽게 적는다 (원본 값이 날짜가 아니면 그대로 둔다). */
export function koreanDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'medium' }).format(date);
}

export function buildAttendanceWorkbook(data: AttendanceData, metadata: (string | number)[][], labels: AttendanceExportLabels) {
  const book = XLSX.utils.book_new();
  const statuses = { pending: labels.pending, attended: labels.attended, absent: labels.absent };
  const roster = XLSX.utils.aoa_to_sheet([[labels.name, labels.status], ...data.people.map(person => [person.full_name, statuses[person.status]])]);
  roster['!cols'] = [{ wch: 30 }, { wch: 24 }];
  const history = XLSX.utils.aoa_to_sheet([[labels.version, labels.changedAt, labels.changedBy, labels.attendedCount], ...data.history.map(entry => [entry.version, koreanDateTime(entry.changed_at), entry.changed_by, entry.attended_count])]);
  history['!cols'] = [{ wch: 12 }, { wch: 30 }, { wch: 30 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(book, roster, labels.roster);
  XLSX.utils.book_append_sheet(book, history, labels.history);
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(metadata), labels.criteria);
  return book;
}

export async function loadAttendanceExport(
  loadSession: () => Promise<{ title: string; training_date: string; branch_name: string; trainer_name: string } | undefined>,
  loadAttendance: () => Promise<unknown>,
) {
  const [session, raw] = await Promise.all([loadSession(), loadAttendance()]);
  if (!session) throw new Error('허용된 기록을 확인하지 못했습니다.');
  return { session, attendance: attendanceSchema.parse(raw) };
}