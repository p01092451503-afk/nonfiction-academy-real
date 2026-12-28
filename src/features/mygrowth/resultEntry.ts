import { z } from 'zod';

export function koreanToday(now = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** 하루를 넘는 진행 시간은 입력 실수로 보고 받지 않습니다 (트레이너 코칭 기록과 같은 기준). */
export const MAX_SESSION_MINUTES = 1440;

export function validSessionMinutes(actual: string): boolean {
  const n = Number(actual);
  return actual.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= MAX_SESSION_MINUTES;
}

/** 코칭 담당자 본인은 코칭받는 직원 목록에 넣지 않습니다. */
export function coachees<T extends { user_id: string }>(staff: T[], coachId: string): T[] {
  return staff.filter(s => s.user_id !== coachId);
}

export function parseResultEntry(date: string, actual: string, now = new Date()) {
  return z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => value <= koreanToday(now)),
    actual: z.string().trim().min(1).transform(Number).pipe(z.number().int().positive().max(MAX_SESSION_MINUTES)),
  }).parse({ date, actual });
}
/** 스토어매니저 코칭명(2026-12-22 고객 회신 6번). 서버도 이 3개만 저장합니다. */
export const MANAGER_COACHING_TITLES = ['세일즈 및 고객응대', '직급별 역량 및 팀워크', '오퍼레이션'] as const;
