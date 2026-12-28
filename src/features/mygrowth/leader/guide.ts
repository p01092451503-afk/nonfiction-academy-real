import { z } from 'zod';

/** 검수본 42쪽 「주차별 콘텐츠」의 값과 규칙. 저장 구조의 검사(0082)와 같은 조건입니다. */
export const WEEKS = [1, 2, 3, 4, 5] as const;
export const TASKS = ['elearning', 'roleplay', 'quiz', 'review', 'other'] as const;
export type Task = (typeof TASKS)[number];
export const TASK_LABELS: Record<Task, string> = { elearning: '이러닝', roleplay: '롤플레잉', quiz: '퀴즈', review: '복습', other: '기타' };
export const COUNTRIES: Record<string, string> = { KR: '한국', JP: '일본', HK: '홍콩', US: '미국' };
export const MAX_ROWS = 20;
export const MAX_COURSES = 10;
export const MAX_FILES = 10;
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const FILE_ACCEPT = '.doc,.docx,.pdf,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.gif,.webp';
const FILE_NAME = /\.(docx?|pdf|xlsx?|pptx?|png|jpe?g|gif|webp)$/i;

export const guideSchema = z.object({
  id: z.string(), year: z.number(), month: z.number(), target_country: z.string().nullable(),
  product: z.string(), main_topic: z.string(), monthly_meeting: z.string().nullable(), common_apply: z.boolean(),
  created_at: z.string(),
  guide_rows: z.array(z.object({
    weeks: z.array(z.number()), comments: z.string(), tasks: z.array(z.enum(TASKS)), other_task: z.string(),
    learning_type: z.enum(['new', 'review']), courses: z.array(z.object({ id: z.string(), title: z.string().nullable() })),
  })),
  files: z.array(z.object({ id: z.string(), filename: z.string(), bytes: z.number() })),
});
export type Guide = z.infer<typeof guideSchema>;
export type GuideRow = Guide['guide_rows'][number];
export type GuideFile = Guide['files'][number];
export type GuideDraft = {
  id: string | null; year: number; month: number; country: string;
  product: string; mainTopic: string; meeting: string; common: boolean; rows: GuideRow[];
};

export const blankRow = (): GuideRow => ({ weeks: [], comments: '', tasks: [], other_task: '', learning_type: 'new', courses: [] });

export function draftFrom(guide: Guide | undefined, today: string): GuideDraft {
  if (!guide) return { id: null, year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)), country: '', product: '', mainTopic: '', meeting: '', common: false, rows: [blankRow()] };
  return { id: guide.id, year: guide.year, month: guide.month, country: guide.target_country ?? '', product: guide.product, mainTopic: guide.main_topic, meeting: guide.monthly_meeting ?? '', common: guide.common_apply, rows: guide.guide_rows };
}

/** 「과제 및 E-learning 공통 적용」: 첫 행의 과제·E-learning 을 다른 행에도 넣습니다. */
export function applyCommon(rows: GuideRow[], common: boolean): GuideRow[] {
  if (!common || rows.length < 2) return rows;
  const [first] = rows;
  return rows.map((row) => ({ ...row, tasks: [...first.tasks], other_task: first.other_task, learning_type: first.learning_type, courses: [...first.courses] }));
}

export type DraftProblem = 'product' | 'topic' | 'weeks' | 'other';
export function draftProblem(draft: GuideDraft): DraftProblem | null {
  if (!draft.product.trim()) return 'product';
  if (!draft.mainTopic.trim()) return 'topic';
  if (draft.rows.some((row) => !row.weeks.length)) return 'weeks';
  if (applyCommon(draft.rows, draft.common).some((row) => row.tasks.includes('other') && !row.other_task.trim())) return 'other';
  return null;
}

export function savePayload(draft: GuideDraft) {
  return {
    _id: draft.id as string, _year: draft.year, _month: draft.month, _country: (draft.country || null) as string,
    _product: draft.product.trim(), _main_topic: draft.mainTopic.trim(), _meeting: draft.meeting.trim(), _common: draft.common,
    _rows: applyCommon(draft.rows, draft.common).map((row) => ({
      weeks: [...row.weeks].sort(), comments: row.comments.trim(), tasks: TASKS.filter((t) => row.tasks.includes(t)),
      other_task: row.tasks.includes('other') ? row.other_task.trim() : '', learning_type: row.learning_type, course_ids: row.courses.map((c) => c.id),
    })),
  };
}

/** 한 행의 주차: 이어진 주차는 「2~3」, 떨어진 주차는 「1, 3」. */
export function weekSpan(weeks: number[]) {
  const spans: [number, number][] = [];
  for (const week of [...weeks].sort((a, b) => a - b)) {
    const last = spans.at(-1);
    if (last && week === last[1] + 1) last[1] = week; else spans.push([week, week]);
  }
  return spans.map(([a, b]) => (a === b ? `${a}` : `${a}~${b}`)).join(', ');
}

export const acceptsFile = (name: string, size: number) => FILE_NAME.test(name) && name.length <= 200 && size >= 1 && size <= MAX_FILE_BYTES;
