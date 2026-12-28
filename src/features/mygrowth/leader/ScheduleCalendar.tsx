import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { k } from '../uiText';
import { QueryState } from '../screens/Shared';
import { useLeaderSchedule, type ScheduleEntry } from './data';
import { monthCells } from './period';
import { useWeeklyContents } from './WeeklyContents';

const selectClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
const kindLabel = (kind: 'relay' | 'off') => (kind === 'relay' ? k('전파교육') : k('휴무'));

/** 러닝리더 본인 매장 날짜 작성. 매장은 서버가 정합니다. */
function DayEditor({ date, entry, year, month, onDone }: { date: string; entry?: ScheduleEntry; year: number; month: number; onDone: (message: string) => void }) {
  const { user } = useUser();
  const client = useQueryClient();
  const [kind, setKind] = useState<'relay' | 'off'>(entry?.kind ?? 'relay');
  const [content, setContent] = useState(entry?.content_id ?? '');
  const [people, setPeople] = useState<string[]>(entry?.attendees?.map((a) => a.user_id) ?? []);
  const [note, setNote] = useState(entry?.note ?? '');
  const [error, setError] = useState('');
  const contents = useWeeklyContents(year, month);
  const staff = useQuery({ queryKey: ['mygrowth-ll-staff', user?.id], enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false, queryFn: async () => { const { data, error: e } = await supabase.rpc('mygrowth_ll_staff'); if (e) throw e; return data ?? []; } });
  const refresh = async () => { await client.invalidateQueries({ queryKey: ['mygrowth-ll-schedule'] }); await client.invalidateQueries({ queryKey: ['mygrowth-ll-branches'] }); };
  const save = useMutation({
    mutationFn: async () => {
      const relay = kind === 'relay';
      const known = new Set((staff.data ?? []).map((p) => p.user_id));
      const { error: e } = await supabase.rpc('mygrowth_ll_schedule_save', { _date: date, _kind: kind, _content_id: (relay && content ? content : null) as string, _attendee_ids: relay ? people.filter((id) => known.has(id)) : [], _note: note });
      if (e) throw e;
    },
    onSuccess: async () => { await refresh(); onDone(k('일정을 저장했습니다.')); },
    onError: () => setError(k('저장하지 못했습니다. 입력과 담당 매장을 확인해 주십시오.')),
  });
  const cancel = useMutation({
    mutationFn: async () => { const { error: e } = await supabase.rpc('mygrowth_ll_schedule_cancel', { _date: date }); if (e) throw e; },
    onSuccess: async () => { await refresh(); onDone(k('일정을 취소했습니다.')); },
    onError: () => setError(k('처리하지 못했습니다.')),
  });
  return (
    <form className="min-w-0 space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <div className="min-w-0 space-y-2"><Label htmlFor="ll-kind">{k('유형')}</Label><select id="ll-kind" className={selectClass} value={kind} onChange={(e) => setKind(e.target.value as 'relay' | 'off')}><option value="relay">{k('전파교육')}</option><option value="off">{k('휴무')}</option></select></div>
      {kind === 'relay' && (
        <>
          <div className="min-w-0 space-y-2"><Label htmlFor="ll-content">{k('주차별 콘텐츠 · 선택')}</Label><select id="ll-content" className={selectClass} value={content} onChange={(e) => setContent(e.target.value)}><option value="">{k('선택 안 함')}</option>{(contents.data ?? []).map((c) => <option key={c.id} value={c.id}>{k('{{month}}월 {{week}}주차', { month: c.month, week: c.week })} · {c.title}</option>)}</select></div>
          <fieldset className="min-w-0 space-y-2">
            <legend className="text-sm font-medium">{k('참석 직원')} <span className="text-muted-foreground">{people.length}{k('명 선택')}</span></legend>
            {staff.isError ? <p role="alert" className="text-sm text-muted-foreground">{k('직원 목록을 불러오지 못했습니다.')}</p>
              : staff.data?.length ? <ul className="grid min-w-0 gap-2 sm:grid-cols-2">{staff.data.map((person) => (
                <li key={person.user_id} className="min-w-0"><label className="flex min-h-12 min-w-0 cursor-pointer items-center gap-3 rounded-lg border border-border bg-background px-3">
                  <Checkbox aria-label={k('{{name}} 선택', { name: person.full_name })} checked={people.includes(person.user_id)} onCheckedChange={(on) => setPeople(on ? [...people, person.user_id] : people.filter((id) => id !== person.user_id))} />
                  <span className="min-w-0 break-words text-sm">{person.full_name}{person.is_manager && <span className="ml-1 text-xs text-muted-foreground">{k('스토어매니저')}</span>}</span>
                </label></li>
              ))}</ul> : <p className="text-sm text-muted-foreground">{k('선택할 직원이 없습니다.')}</p>}
          </fieldset>
        </>
      )}
      <div className="min-w-0 space-y-2"><Label htmlFor="ll-note">{k('메모 · 선택')}</Label><Textarea id="ll-note" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        {entry && <Button type="button" variant="ghost" disabled={cancel.isPending} onClick={() => { if (window.confirm(k('이 날짜의 일정을 취소할까요?'))) cancel.mutate(); }}>{k('일정 취소')}</Button>}
        <Button type="submit" disabled={save.isPending}>{k('일정 저장')}</Button>
      </div>
    </form>
  );
}

export default function ScheduleCalendar({ branchId, year, month, editable = false }: { branchId: string | undefined; year: number; month: number; editable?: boolean }) {
  const query = useLeaderSchedule(branchId, year, month);
  const [selected, setSelected] = useState<string>();
  const [notice, setNotice] = useState('');
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  const day = selected?.startsWith(prefix) ? selected : undefined;
  const byDate = new Map((query.data ?? []).map((entry) => [entry.schedule_date, entry]));
  const entry = day ? byDate.get(day) : undefined;
  return (
    <QueryState query={query}>
      <div className="min-w-0 space-y-4">
        {notice && <p role="status" className="rounded-md bg-secondary/60 p-3 text-sm">{notice}</p>}
        <div className="grid min-w-0 grid-cols-7 gap-1 text-center text-xs text-muted-foreground" aria-hidden="true">{['일', '월', '화', '수', '목', '금', '토'].map((d) => <span key={d}>{k(d)}</span>)}</div>
        <div className="grid min-w-0 grid-cols-7 gap-1">
          {monthCells(year, month).map((date, index) => {
            if (!date) return <span key={`blank-${index}`} />;
            const item = byDate.get(date);
            return (
              <button key={date} type="button" aria-pressed={day === date} aria-label={`${Number(date.slice(8))}${k('일')}${item ? ` ${kindLabel(item.kind)}` : ''}`}
                onClick={() => { setSelected(date); setNotice(''); }}
                className={`flex min-h-14 min-w-0 flex-col items-center gap-1 rounded-md border p-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${day === date ? 'border-primary' : 'border-border'}`}>
                <span>{Number(date.slice(8))}</span>
                {item && <span className={`w-full truncate rounded px-0.5 text-[10px] ${item.kind === 'relay' ? 'bg-success/15 text-foreground' : 'bg-muted text-muted-foreground'}`}>{item.kind === 'relay' ? k('전파') : k('휴무')}</span>}
              </button>
            );
          })}
        </div>
        {day && (
          <section aria-label={day} className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4">
            <h3 className="font-semibold">{day}</h3>
            {editable ? <DayEditor key={`${day}-${entry?.kind ?? 'new'}`} date={day} entry={entry} year={year} month={month} onDone={(message) => { setSelected(undefined); setNotice(message); }} />
              : entry ? (
                <div className="min-w-0 space-y-2 text-sm">
                  <p className="font-medium">{kindLabel(entry.kind)}{entry.content_title ? ` · ${entry.content_title}` : ''}</p>
                  {entry.kind === 'relay' && <p className="break-words text-muted-foreground">{k('참석 직원')} {entry.attendee_count}{k('명')}{entry.attendees?.length ? ` · ${entry.attendees.map((a) => a.full_name).join(', ')}` : ''}</p>}
                  {entry.note && <p className="whitespace-pre-wrap break-words">{entry.note}</p>}
                </div>
              ) : <p className="text-sm text-muted-foreground">{k('등록된 일정이 없습니다.')}</p>}
          </section>
        )}
      </div>
    </QueryState>
  );
}
