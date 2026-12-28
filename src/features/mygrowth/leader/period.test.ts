import { describe, expect, it } from 'vitest';
import { monthCells, readPeriod, shiftMonth } from './period';

describe('월 달력', () => {
  it('주소의 연·월을 읽고, 없으면 이번 달입니다', () => {
    expect(readPeriod(new URLSearchParams('year=2027&month=1'), '2026-12-28')).toEqual({ year: 2027, month: 1 });
    expect(readPeriod(new URLSearchParams('month=13'), '2026-12-28')).toEqual({ year: 2026, month: 12 });
  });
  it('해를 넘겨 이동합니다', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 });
  });
  it('2026년 12월은 화요일에 시작해 31일입니다', () => {
    const cells = monthCells(2026, 12);
    expect(cells.filter((c) => c === null)).toHaveLength(2);
    expect(cells.at(-1)).toBe('2026-12-31');
  });
});
