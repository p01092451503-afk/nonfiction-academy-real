import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { buildAttendanceWorkbook, loadAttendanceExport, type AttendanceData } from './attendanceExport';

const data: AttendanceData = { version: 2, updated_at: '2026-11-15T09:00:00Z', people: [
  { user_id: '00000000-0000-4000-8000-000000000001', full_name: '=1+1', status: 'attended' },
  { user_id: '00000000-0000-4000-8000-000000000002', full_name: '미참석 직원', status: 'absent' },
  { user_id: '00000000-0000-4000-8000-000000000003', full_name: '확인 대기 직원', status: 'pending' },
], history: [{ version: 1, changed_at: '2026-11-15T08:00:00Z', changed_by: '담당자', attended_count: 2 }, { version: 2, changed_at: '2026-11-15T09:00:00Z', changed_by: '담당자', attended_count: 1 }] };
const labels = { roster: '참석 명단', history: '변경 이력', criteria: '조회 기준', name: '이름', status: '참석 상태', pending: '확인 대기', attended: '참석', absent: '미참석', version: '차수', changedAt: '변경 시각', changedBy: '변경자', attendedCount: '참석 인원' };
const session = { title: '교육', training_date: '2026-11-15', branch_name: '성수', trainer_name: '담당자' };
describe('참석 명단 내려받기', () => {
  it('참석·미참석·대기를 구분하고 변경 이력을 숫자로 보존합니다', () => {
    const book = buildAttendanceWorkbook(data, [['제목', session.title]], labels);
    const read = XLSX.read(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), { type: 'array' });
    expect(XLSX.utils.sheet_to_json(read.Sheets['참석 명단'], { header: 1 })).toEqual([['이름', '참석 상태'], ['=1+1', '참석'], ['미참석 직원', '미참석'], ['확인 대기 직원', '확인 대기']]);
    expect(read.Sheets['변경 이력'].D3.v).toBe(1);
    expect(read.Sheets['변경 이력'].B2.v).toBe('2026-11-15 17:00:00');
    expect(read.Sheets['참석 명단'].A2.f).toBeUndefined();
    expect(read.Sheets['참석 명단'].A2.t).toBe('s');
  });
  it('명단에 사용자 식별자나 코칭 원문을 포함하지 않습니다', () => {
    const book = buildAttendanceWorkbook(data, [], labels);
    const values = JSON.stringify(book.Sheets);
    expect(values).not.toContain(data.people[0].user_id);
    expect(book.SheetNames).toEqual(['참석 명단', '변경 이력', '조회 기준']);
  });
  it('내려받을 때 두 원본을 새로 조회합니다', async () => {
    const calls: string[] = [];
    const result = await loadAttendanceExport(async () => { calls.push('기록'); return session; }, async () => { calls.push('참석'); return data; });
    expect(calls).toEqual(['기록', '참석']);
    expect(result.attendance.version).toBe(2);
  });
  it('기록 접근이 회수되면 명단을 반환하지 않습니다', async () => {
    await expect(loadAttendanceExport(async () => undefined, async () => data)).rejects.toThrow('허용된 기록');
  });
  it('참석 조회가 거부되거나 응답이 잘못되면 파일을 만들지 않습니다', async () => {
    await expect(loadAttendanceExport(async () => session, async () => { throw new Error('권한 거부'); })).rejects.toThrow('권한 거부');
    await expect(loadAttendanceExport(async () => session, async () => ({ ...data, version: -1 }))).rejects.toThrow();
  });
});