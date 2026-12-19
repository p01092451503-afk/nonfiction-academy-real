import { describe, expect, it } from 'vitest';
import { answerText, cleanAnswers, cleanQuestions, missingRequired, questionProblem, responseRate, summarize, type SurveyQuestion } from './survey';

const qs: SurveyQuestion[] = [
  { id: 'a', type: 'single', text: '만족도', options: ['좋음', '보통', '나쁨'], required: true },
  { id: 'b', type: 'multi', text: '도움이 된 부분', options: ['제품', '응대'], required: false },
  { id: 'c', type: 'text', text: '의견', required: false },
  { id: 'd', type: 'scale', text: '추천 정도', required: true },
];

describe('집합 교육 설문', () => {
  it('문항 유형은 객관식(단일·복수)·주관식·척도형이며 객관식은 선택지가 2개 이상이어야 합니다', () => {
    expect(questionProblem('교육 피드백', qs)).toBeNull();
    expect(questionProblem('', qs)).toBe('설문 제목을 입력해 주십시오.');
    expect(questionProblem('교육 피드백', [])).toBe('문항을 1개 이상 추가해 주십시오.');
    expect(questionProblem('교육 피드백', [{ id: 'x', type: 'single', text: '질문', options: ['하나'], required: true }])).toContain('선택지는 2개에서 10개');
    expect(questionProblem('교육 피드백', [{ id: 'x', type: 'multi', text: '질문', options: ['하나', ' '], required: true }])).toContain('빈 선택지');
    expect(questionProblem('교육 피드백', [{ id: 'x', type: 'scale', text: ' ', required: true }])).toContain('질문을 입력');
  });
  it('주관식·척도형은 선택지를 저장하지 않습니다', () => {
    expect(cleanQuestions([{ id: 'x', type: 'text', text: ' 의견 ', options: ['남은 값'], required: false }])).toEqual([{ id: 'x', type: 'text', text: '의견', required: false }]);
  });
  it('필수 문항에 답하지 않으면 그 번호를 알려 주고, 빈 답은 보내지 않습니다', () => {
    expect(missingRequired(qs, { a: 0, c: '  ' })).toEqual([4]);
    expect(missingRequired(qs, { a: 0, d: 5 })).toEqual([]);
    expect(cleanAnswers(qs, { a: 0, b: [], c: ' ', d: 3 })).toEqual({ a: 0, d: 3 });
  });
  it('문항별로 선택 수, 5점 평균, 주관식 답을 모읍니다', () => {
    const s = summarize(qs, [{ answers: { a: 0, b: [0, 1], c: '좋았습니다', d: 5 } }, { answers: { a: 2, b: [1], d: 4 } }, { answers: { a: 0, d: 3 } }]);
    expect(s[0]).toEqual({ id: 'a', answered: 3, counts: [2, 0, 1] });
    expect(s[1]).toEqual({ id: 'b', answered: 2, counts: [1, 2] });
    expect(s[2]).toEqual({ id: 'c', answered: 1, texts: ['좋았습니다'] });
    expect(s[3]).toEqual({ id: 'd', answered: 3, counts: [0, 0, 1, 1, 1], average: 4 });
    expect(summarize(qs, [])[3].average).toBeNull();
  });
  it('응답률은 참석자 대비 응답 수이며 참석자가 없으면 계산하지 않습니다', () => {
    expect(responseRate(3, 4)).toBe(75);
    expect(responseRate(0, 0)).toBeNull();
  });
  it('답을 글로 보여 줍니다', () => {
    expect(answerText(qs[0], 1)).toBe('보통');
    expect(answerText(qs[1], [0, 1])).toBe('제품, 응대');
    expect(answerText(qs[3], 4)).toBe('4점');
    expect(answerText(qs[2], undefined)).toBe('');
  });
});
