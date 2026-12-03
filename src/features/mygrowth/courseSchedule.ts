// 오프라인 교육 과정의 교육 일정: 화면 입력 확인과 표시 순서. 저장 권한과 최종 검증은 서버 함수가 한다.
export type CourseSchedule = { id: string; session_date: string; start_time: string; end_time: string | null; location: string; note: string | null };
export type ScheduleForm = { id: string | null; courseId: string; date: string; start: string; end: string; location: string; note: string };

/** 저장 전에 빠지거나 어긋난 입력을 한국어 안내로 돌려준다. 문제가 없으면 빈 문자열. */
export function scheduleProblem(f: Pick<ScheduleForm, 'date' | 'start' | 'end' | 'location'>): string {
  if (!f.date || !f.start || !f.location.trim()) return '교육 일자, 시작 시각, 장소를 입력해 주십시오.';
  if (f.end && f.end <= f.start) return '종료 시각은 시작 시각보다 늦어야 합니다.';
  return '';
}

/** 오늘 이후 일정은 가까운 순, 지난 일정은 최근 순으로 나눈다. */
export function splitSchedules(list: CourseSchedule[], today: string) {
  const sorted = [...list].sort((a, b) => `${a.session_date} ${a.start_time}`.localeCompare(`${b.session_date} ${b.start_time}`));
  return { upcoming: sorted.filter(s => s.session_date >= today), past: sorted.filter(s => s.session_date < today).reverse() };
}

/** 예: 2026-12-10 (목) 14:00–16:00 */
export function scheduleLabel(s: Pick<CourseSchedule, 'session_date' | 'start_time' | 'end_time'>, lang = 'ko'): string {
  let day = '';
  try { day = new Intl.DateTimeFormat(lang === 'yue' ? 'zh-HK' : lang, { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${s.session_date}T00:00:00Z`)); } catch { day = ''; }
  return `${s.session_date}${day ? ` (${day})` : ''} ${s.start_time}${s.end_time ? `–${s.end_time}` : ''}`;
}
