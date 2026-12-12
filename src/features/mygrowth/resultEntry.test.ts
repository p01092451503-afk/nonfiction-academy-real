import { describe, expect, it } from 'vitest';
import { coachees, koreanToday, parseResultEntry, validSessionMinutes } from './resultEntry';

const now = new Date('2026-11-21T02:45:00Z');
describe('실시 후 결과 입력 규칙', () => {
  it('사전 계획 없이 실제 일자와 시간만 받습니다', () => {
    expect(parseResultEntry('2026-11-18', '47', now)).toEqual({ date: '2026-11-18', actual: 47 });
  });
  it('실제 시간 없이 결과를 저장하지 않습니다', () => {
    expect(() => parseResultEntry('2026-11-18', '', now)).toThrow();
  });
  it('미래 일자로 사전 등록할 수 없습니다', () => {
    expect(() => parseResultEntry('2026-11-22', '19', now)).toThrow();
  });
  it('한국 날짜 기준으로 오늘 실시한 결과를 허용합니다', () => {
    const midnight = new Date('2026-11-20T15:00:00Z');
    expect(koreanToday(midnight)).toBe('2026-11-21');
    expect(parseResultEntry('2026-11-21', '19', midnight).actual).toBe(19);
  });
  it('하루(1440분)를 넘는 진행 시간은 받지 않습니다', () => {
    expect(parseResultEntry('2026-11-18', '1440', now).actual).toBe(1440);
    expect(() => parseResultEntry('2026-11-18', '1441', now)).toThrow();
    expect(validSessionMinutes('1440')).toBe(true);
    expect(validSessionMinutes('2000')).toBe(false);
    expect(validSessionMinutes('0')).toBe(false);
    expect(validSessionMinutes('')).toBe(false);
  });
  it('코칭 담당자 본인은 코칭받는 직원 목록에서 뺍니다', () => {
    const staff = [{ user_id: 'manager' }, { user_id: 'staff-1' }, { user_id: 'staff-2' }];
    expect(coachees(staff, 'manager').map(s => s.user_id)).toEqual(['staff-1', 'staff-2']);
  });
});
