import { z } from 'zod';

export function koreanToday(now = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function parseResultEntry(date: string, actual: string, now = new Date()) {
  return z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => value <= koreanToday(now)),
    actual: z.string().trim().min(1).transform(Number).pipe(z.number().int().positive().max(2147483647)),
  }).parse({ date, actual });
}