import { describe, expect, it } from 'vitest';
import { scheduleLabel, scheduleProblem, splitSchedules, type CourseSchedule } from './courseSchedule';

const row = (id: string, session_date: string, start_time = '10:00'): CourseSchedule => ({ id, session_date, start_time, end_time: null, location: '본사', note: null });

describe('오프라인 교육 일정', () => {
  it('교육 일자·시작 시각·장소가 없으면 저장하지 않습니다', () => {
    expect(scheduleProblem({ date: '', start: '10:00', end: '', location: '본사' })).toContain('입력해 주십시오');
    expect(scheduleProblem({ date: '2026-12-10', start: '', end: '', location: '본사' })).toContain('입력해 주십시오');
    expect(scheduleProblem({ date: '2026-12-10', start: '10:00', end: '', location: '   ' })).toContain('입력해 주십시오');
  });
  it('종료 시각은 시작 시각보다 늦어야 하고, 비워 둘 수 있습니다', () => {
    expect(scheduleProblem({ date: '2026-12-10', start: '14:00', end: '14:00', location: '본사' })).toContain('늦어야');
    expect(scheduleProblem({ date: '2026-12-10', start: '14:00', end: '13:00', location: '본사' })).toContain('늦어야');
    expect(scheduleProblem({ date: '2026-12-10', start: '14:00', end: '16:00', location: '본사' })).toBe('');
    expect(scheduleProblem({ date: '2026-12-10', start: '14:00', end: '', location: '본사' })).toBe('');
  });
  it('오늘 일정은 예정에 넣고, 예정은 가까운 순·지난 일정은 최근 순으로 보여 줍니다', () => {
    const { upcoming, past } = splitSchedules([row('c', '2026-12-20'), row('a', '2026-11-01'), row('t', '2026-12-03', '09:00'), row('b', '2026-11-20')], '2026-12-03');
    expect(upcoming.map(s => s.id)).toEqual(['t', 'c']);
    expect(past.map(s => s.id)).toEqual(['b', 'a']);
  });
  it('일정을 날짜·요일·시간으로 표시합니다', () => {
    expect(scheduleLabel({ session_date: '2026-12-10', start_time: '14:00', end_time: '16:00' })).toBe('2026-12-10 (목) 14:00–16:00');
    expect(scheduleLabel({ session_date: '2026-12-10', start_time: '14:00', end_time: null })).toBe('2026-12-10 (목) 14:00');
  });
});
