import { z } from 'zod';

/** Trainer coaching is recorded after it happened: no planned minutes, actual date/time/minutes, content and result are all required. */
export const coachingRecordSchema = z.object({
  title: z.string().trim().min(1).max(200),
  branch: z.string().uuid(),
  trainer: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  location: z.string().trim().min(1).max(300),
  minutes: z.number().int().min(1).max(1440),
  content: z.string().trim().min(1).max(5000),
  result: z.string().trim().min(1).max(5000),
  targets: z.array(z.string().uuid()).min(1),
});
export type CoachingRecordInput = z.infer<typeof coachingRecordSchema>;

/** Current wall-clock date and time in Korea, the timezone the server uses for the same rule. */
export function seoulNow(now: Date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(p => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** Only coaching that already started can be recorded. */
export function alreadyHeld(date: string, time: string, now: Date = new Date()) {
  const n = seoulNow(now);
  return `${date}T${time}` <= `${n.date}T${n.time}`;
}

export type CoachingRecordIssue = 'required' | 'future';
export function coachingRecordIssue(input: unknown, now: Date = new Date()): CoachingRecordIssue | null {
  const parsed = coachingRecordSchema.safeParse(input);
  if (!parsed.success) return 'required';
  return alreadyHeld(parsed.data.date, parsed.data.time, now) ? null : 'future';
}

/** Earlier pre-registered sessions are kept and shown apart from post-coaching records. */
export function isPostRecord(row: { record_mode?: string | null }) { return row.record_mode === 'post_record'; }
