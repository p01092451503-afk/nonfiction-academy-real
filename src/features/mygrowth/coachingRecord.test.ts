import { describe, expect, it } from 'vitest';
import { alreadyHeld, coachingRecordIssue, coachingRecordSchema, isPostRecord, seoulNow } from './coachingRecord';

const id = (n: number) => `b0000000-0000-4000-8000-0000000000${n}`;
const valid = { title: '고객 응대 코칭', branch: id(11), trainer: id(21), date: '2026-12-02', time: '14:30', location: '성수 매장', minutes: 40, content: '시향 안내 순서를 함께 연습했습니다.', result: '첫 인사 뒤 질문을 먼저 하도록 피드백했습니다.', targets: [id(23)] };
const now = new Date('2026-12-03T06:00:00Z'); // 한국 시간 2026-12-03 15:00

describe('트레이너 코칭 사후 기록 규칙', () => {
  it('계획 시간 없이 실제 진행 내용만으로 저장할 수 있습니다', () => {
    expect(coachingRecordIssue(valid, now)).toBeNull();
    expect(Object.keys(coachingRecordSchema.shape)).not.toContain('planned');
  });
  it('실제 날짜·시작 시각·진행 시간·장소가 없으면 저장할 수 없습니다', () => {
    for (const patch of [{ date: '' }, { time: '' }, { minutes: 0 }, { location: ' ' }]) expect(coachingRecordIssue({ ...valid, ...patch }, now)).toBe('required');
  });
  it('코칭 내용과 결과가 모두 있어야 합니다', () => {
    expect(coachingRecordIssue({ ...valid, content: ' ' }, now)).toBe('required');
    expect(coachingRecordIssue({ ...valid, result: '' }, now)).toBe('required');
  });
  it('코칭받은 직원이 한 명 이상 있어야 합니다', () => {
    expect(coachingRecordIssue({ ...valid, targets: [] }, now)).toBe('required');
  });
  it('아직 진행하지 않은 미래 일시는 기록할 수 없습니다', () => {
    expect(coachingRecordIssue({ ...valid, date: '2026-12-04' }, now)).toBe('future');
    expect(coachingRecordIssue({ ...valid, date: '2026-12-03', time: '15:01' }, now)).toBe('future');
    expect(coachingRecordIssue({ ...valid, date: '2026-12-03', time: '15:00' }, now)).toBeNull();
  });
  it('한국 시간 기준으로 오늘을 판단합니다', () => {
    expect(seoulNow(new Date('2026-12-02T15:30:00Z'))).toEqual({ date: '2026-12-03', time: '00:30' });
    expect(alreadyHeld('2026-12-03', '00:10', new Date('2026-12-02T15:30:00Z'))).toBe(true);
  });
  it('예전 예정 등록 기록은 사후 기록과 구분합니다', () => {
    expect(isPostRecord({ record_mode: 'post_record' })).toBe(true);
    expect(isPostRecord({ record_mode: 'scheduled' })).toBe(false);
    expect(isPostRecord({})).toBe(false);
  });
});
