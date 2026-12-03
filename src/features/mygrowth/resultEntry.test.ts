import { describe, expect, it } from 'vitest';
import { koreanToday, parseResultEntry } from './resultEntry';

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
});