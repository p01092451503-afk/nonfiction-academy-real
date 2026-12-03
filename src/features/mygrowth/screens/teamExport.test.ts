import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { buildTeamWorkbook } from './teamExport';
import { filterTeamRows, type TeamRow } from './teamData';
const row: TeamRow = { user_id: 'own', full_name: '=1+1', branch_id: 'a', branch_name: '성수', is_senior: false, courses: 2, courses_completed: 1, avg_progress: 68, offline_targets: 4, offline_attended: 3, field_coaching: 2, manager_coaching: 2, plans_needed: 4, plans_written: 1, followup_needed: 0, can_open: true };
const headers = Array.from({ length: 12 }, (_, index) => String(index));
describe('팀 성장 내려받기', () => {
  it('현재 요약 숫자만 보존하며 이름을 수식으로 실행하지 않습니다', () => {
    const workbook = buildTeamWorkbook([row], headers, [], true);
    const read = XLSX.read(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }), { type: 'array' });
    expect(XLSX.utils.sheet_to_json(read.Sheets['팀 성장 현황'], { header: 1 })[1]).toEqual(['=1+1', '성수', 2, 1, 4, 3, 2, 2, 4, 1, 3, 0]);
    expect(read.Sheets['팀 성장 현황'].A2.f).toBeUndefined();
  });
  it('매니저 집계 권한을 확인하지 못하면 빈칸으로 내보냅니다', () => {
    expect(buildTeamWorkbook([row], headers, [], false).Sheets['팀 성장 현황'].H2).toBeUndefined();
  });
  it('검색과 상태 조건에 해당하는 허용 요약만 내보냅니다', () => {
    const rows = filterTeamRows([row, { ...row, full_name: '다른 직원', plans_needed: 1, plans_written: 1 }], '=1+1', 'missing');
    const sheet = buildTeamWorkbook(rows, headers, [], false).Sheets['팀 성장 현황'];
    expect(sheet.A2.v).toBe('=1+1');
    expect(sheet.A3).toBeUndefined();
  });
});