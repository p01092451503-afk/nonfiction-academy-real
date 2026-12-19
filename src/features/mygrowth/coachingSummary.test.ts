import { describe, expect, it } from 'vitest';
import { splitCoachingSummary } from './coachingSummary';
import { EDITOR_PREFIX, isEditorText } from './components/coachingEditorText';

describe('담당자 화면 코칭 기록 나누기', () => {
  it('항목별로 나누고 서식 표시가 각 항목의 맨 앞에 오게 합니다', () => {
    const summary = `관찰: 교대 때 인계가 빠졌습니다.\n매니저 피드백: ${EDITOR_PREFIX}**인계 순서 확인**\n1. 선호 향 전달\n2. 시향 제품 전달\n다음 실행: 세 줄로 적습니다.`;
    const sections = splitCoachingSummary(summary);
    expect(sections.map(s => s.label)).toEqual(['코칭 주제', '코칭 내용', '다음 실행']);
    expect(isEditorText(sections[1].text)).toBe(true);
    expect(sections[1].text).toContain('2. 시향 제품 전달');
    expect(sections[2].text).toBe('세 줄로 적습니다.');
  });
  it('라벨이 없는 예전 기록은 원문 그대로 한 항목으로 둡니다', () => {
    expect(splitCoachingSummary('고객 인계 내용을 함께 확인합니다.\n둘째 줄')).toEqual([{ label: null, text: '고객 인계 내용을 함께 확인합니다.\n둘째 줄' }]);
  });
  it('트레이너 코칭의 현장 관찰·트레이너 피드백도 나눕니다', () => {
    expect(splitCoachingSummary('현장 관찰: 가\n트레이너 피드백: 나').map(s => s.label)).toEqual(['현장 관찰', '트레이너 피드백']);
  });
  it('스토어매니저 코칭의 관련 자료도 한 항목으로 나눕니다', () => {
    expect(splitCoachingSummary('매니저 피드백: 가\n관련 자료: 응대 안내서 3쪽').map(s => [s.label, s.text])).toEqual([['코칭 내용', '가'], ['관련 자료', '응대 안내서 3쪽']]);
  });
  it('빈 기록은 항목이 없습니다', () => {
    expect(splitCoachingSummary(null)).toEqual([]);
  });
});
