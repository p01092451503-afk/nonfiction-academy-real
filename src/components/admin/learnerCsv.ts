// 학습자 상세 내려받기 파일. 항목과 순서는 고객사 요청(2026-12-08 검수)으로 고정한다.
export type LearnerCsvRow = {
  full_name: string | null; department_name: string | null; country: string | null;
  completed_courses: number; avg_progress: number; learning_minutes: number;
  learning_days: number; comment_count: number; points_earned: number;
};
export const LEARNER_CSV_HEADERS = ["이름", "소속", "국가", "완료강의", "평균진행률", "학습시간(분)", "학습일", "댓글", "포인트"];
const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function learnerCsv(rows: LearnerCsvRow[]) {
  const lines = rows.map((l) => [
    l.full_name, l.department_name, l.country, l.completed_courses, l.avg_progress,
    Math.round(Number(l.learning_minutes) || 0), l.learning_days, l.comment_count, l.points_earned,
  ].map(cell).join(","));
  return "\uFEFF" + [LEARNER_CSV_HEADERS.join(","), ...lines].join("\r\n");
}
