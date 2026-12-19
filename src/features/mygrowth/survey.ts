/** 집합 교육 설문(교육 피드백). 서버가 같은 규칙으로 다시 검사하며, 여기서는 입력 화면의 사전 확인과 결과 집계를 맡습니다. */
export type QuestionType = 'single' | 'multi' | 'text' | 'scale';
export interface SurveyQuestion { id: string; type: QuestionType; text: string; options?: string[]; required: boolean }
export type SurveyAnswer = number | number[] | string;
export type SurveyAnswers = Record<string, SurveyAnswer>;
export interface SurveyResponse { respondent: string | null; submitted_at: string | null; answers: SurveyAnswers }

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = { single: '객관식(단일 선택)', multi: '객관식(복수 선택)', text: '주관식', scale: '척도형(5점)' };
export const SCALE = [1, 2, 3, 4, 5] as const;
const hasOptions = (type: QuestionType) => type === 'single' || type === 'multi';

export function newQuestion(type: QuestionType = 'single'): SurveyQuestion {
  return { id: `q${Math.random().toString(36).slice(2, 10)}`, type, text: '', required: true, ...(hasOptions(type) ? { options: ['', ''] } : {}) };
}

/** 저장 전에 공백을 정리하고, 선택지가 필요 없는 유형에서는 선택지를 뺍니다. */
export function cleanQuestions(questions: SurveyQuestion[]): SurveyQuestion[] {
  return questions.map(q => ({ id: q.id, type: q.type, text: q.text.trim(), required: q.required, ...(hasOptions(q.type) ? { options: (q.options ?? []).map(o => o.trim()) } : {}) }));
}

/** 저장할 수 없는 이유를 한 문장으로 돌려줍니다. 문제가 없으면 null. */
export function questionProblem(title: string, questions: SurveyQuestion[]): string | null {
  if (!title.trim()) return '설문 제목을 입력해 주십시오.';
  if (title.trim().length > 200) return '설문 제목은 200자 이내로 입력해 주십시오.';
  if (questions.length < 1) return '문항을 1개 이상 추가해 주십시오.';
  if (questions.length > 30) return '문항은 30개까지 만들 수 있습니다.';
  for (const [i, q] of cleanQuestions(questions).entries()) {
    if (!q.text) return `${i + 1}번 문항의 질문을 입력해 주십시오.`;
    if (q.text.length > 500) return `${i + 1}번 문항의 질문은 500자 이내로 입력해 주십시오.`;
    if (hasOptions(q.type)) {
      const options = q.options ?? [];
      if (options.length < 2 || options.length > 10) return `${i + 1}번 문항의 선택지는 2개에서 10개까지 넣을 수 있습니다.`;
      if (options.some(o => !o || o.length > 200)) return `${i + 1}번 문항의 빈 선택지를 채우거나 지워 주십시오.`;
    }
  }
  return null;
}

const empty = (v: SurveyAnswer | undefined) => v === undefined || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && v.length === 0);

/** 비어 있는 답은 빼고 보냅니다. */
export function cleanAnswers(questions: SurveyQuestion[], answers: SurveyAnswers): SurveyAnswers {
  return Object.fromEntries(questions.filter(q => !empty(answers[q.id])).map(q => [q.id, answers[q.id]]));
}

/** 답하지 않은 필수 문항의 번호(1부터). */
export function missingRequired(questions: SurveyQuestion[], answers: SurveyAnswers): number[] {
  return questions.flatMap((q, i) => (q.required && empty(answers[q.id]) ? [i + 1] : []));
}

export interface QuestionSummary { id: string; answered: number; counts?: number[]; average?: number | null; texts?: string[] }

export function summarize(questions: SurveyQuestion[], responses: Pick<SurveyResponse, 'answers'>[]): QuestionSummary[] {
  return questions.map(q => {
    const values = responses.map(r => r.answers[q.id]).filter(v => !empty(v)) as SurveyAnswer[];
    if (q.type === 'text') return { id: q.id, answered: values.length, texts: values.map(String) };
    if (q.type === 'scale') {
      const nums = values.filter((v): v is number => typeof v === 'number');
      return { id: q.id, answered: nums.length, counts: SCALE.map(s => nums.filter(n => n === s).length), average: nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : null };
    }
    const picks = values.flatMap(v => (Array.isArray(v) ? v : typeof v === 'number' ? [v] : []));
    return { id: q.id, answered: values.length, counts: (q.options ?? []).map((_, i) => picks.filter(p => p === i).length) };
  });
}

/** 응답률(%). 대상이 없으면 null. */
export function responseRate(responses: number, targets: number): number | null {
  return targets > 0 ? Math.round((responses / targets) * 100) : null;
}

export function answerText(q: SurveyQuestion, value: SurveyAnswer | undefined): string {
  if (empty(value)) return '';
  if (q.type === 'text') return String(value);
  if (q.type === 'scale') return `${value}점`;
  const picks = Array.isArray(value) ? value : [value as number];
  return picks.map(i => q.options?.[i] ?? '').filter(Boolean).join(', ');
}
