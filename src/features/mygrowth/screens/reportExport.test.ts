import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { buildReportWorkbook } from './reportExport';

const row = { scope_key: 'own', scope_label: '=1+1', people: 1, online_minutes: 30, offline_minutes: 90, field_minutes: 45, manager_minutes: 20, manager_hidden: false };
const headings = ['대상', '인원', '온라인', '교육', '현장', '매니저', '비공개'];
describe('시간 보고서 파일', () => {
  it('허용된 집계를 숫자로 보존하며 제목을 수식으로 실행하지 않습니다', () => {
    const book = buildReportWorkbook([row], headings, [['시작일', '2026-01-01']]);
    const read = XLSX.read(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), { type: 'array' });
    expect(XLSX.utils.sheet_to_json(read.Sheets['보고서'], { header: 1 })).toEqual([headings, ['=1+1', 1, 30, 90, 45, 20, false]]);
    expect(read.Sheets['보고서'].A2.f).toBeUndefined();
    expect(read.Sheets['보고서'].A2.t).toBe('s');
  });
  it('일부 비공개 스토어매니저 필드 코칭 시간은 빈칸으로 내보냅니다', () => {
    const book = buildReportWorkbook([{ ...row, manager_hidden: true }], headings, []);
    expect(book.Sheets['보고서'].F2).toBeUndefined();
    expect(book.Sheets['보고서'].G2.v).toBe(true);
  });
});