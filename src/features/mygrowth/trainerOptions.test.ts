import { describe, expect, it } from 'vitest';
import { FOLLOWUP_CHOICES, isFollowupChoice, mergeTrainers } from './trainerOptions';

const dir = (user_id: string, branch_id: string, is_trainer: boolean) => ({ user_id, full_name: user_id, branch_id, branch_name: branch_id, is_trainer });
const opt = (user_id: string, branch_id: string) => ({ user_id, full_name: user_id, branch_id, branch_name: branch_id });

describe('고객사 결정 2026-12-03', () => {
  it('트레이너 한 사람이 여러 지점의 담당자로 선택됩니다', () => {
    const merged = mergeTrainers([dir('직원', '강남', false)], [opt('트레이너', '강남'), opt('트레이너', '부산')]);
    expect(merged.filter(t => t.user_id === '트레이너').map(t => t.branch_id)).toEqual(['강남', '부산']);
    expect(merged.some(t => t.user_id === '직원')).toBe(false);
  });
  it('같은 지점의 같은 트레이너는 한 번만 나옵니다', () => {
    expect(mergeTrainers([dir('트레이너', '강남', true)], [opt('트레이너', '강남')])).toHaveLength(1);
  });
  it('후속 판정은 이행완료와 미이행 두 가지뿐입니다', () => {
    expect([...FOLLOWUP_CHOICES]).toEqual(['completed', 'not_completed']);
    expect(isFollowupChoice('in_progress')).toBe(false);
  });
});
