import { z } from 'zod';
import { koreanToday } from '../resultEntry';

/** 주소(?year=&month=)의 연·월. 없거나 잘못되면 한국 시간의 이번 달. */
export function readPeriod(params: URLSearchParams, today: string = koreanToday()) {
  const year = Number(params.get('year')), month = Number(params.get('month'));
  return {
    year: Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : Number(today.slice(0, 4)),
    month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : Number(today.slice(5, 7)),
  };
}
export function shiftMonth(year: number, month: number, delta: number) {
  const d = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}
/** 일요일 시작 달력 칸. 앞 빈칸은 null. */
export function monthCells(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  return [...Array.from({ length: first }, () => null), ...Array.from({ length: days }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`)];
}

export const contentItemSchema = z.object({ type: z.enum(['course', 'text']), course_id: z.string().optional(), title: z.string().nullable().optional(), body: z.string().optional() });
export type ContentItem = z.infer<typeof contentItemSchema>;
export const contentSchema = z.object({ id: z.string(), year: z.number(), month: z.number(), week: z.number(), title: z.string(), content_type: z.enum(['new', 'review']), items: z.array(contentItemSchema) });
export type WeeklyContent = z.infer<typeof contentSchema>;
