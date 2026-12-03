import { k } from '../uiText';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ClipboardPen, Loader2, Plus, Save, Search } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import TrainingAttendance from '../components/TrainingAttendance';
import { coachingRecordIssue, isPostRecord, seoulNow } from '../coachingRecord';
import { mergeTrainers } from '../trainerOptions';

const blank = () => ({ requestId: crypto.randomUUID(), branch: '', trainer: '', title: '', date: '', time: '', location: '', minutes: '', content: '', result: '', targets: [] as string[] });
const selectClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

/** Trainer coaching: recorded after it actually happened. Earlier pre-registered sessions stay listed, marked apart. */
export default function FieldCoachingRecords() {
  const { user } = useUser();
  // 관리자·트레이너 화면에서는 직원 화면 주소로 가는 유형 전환을 보이지 않는다.
  const learnerArea = useLocation().pathname.startsWith('/my-growth');
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [form, setForm] = useState(blank);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const key = ['mygrowth-field-coaching-records', user?.id];
  const query = useQuery({ queryKey: key, enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false, refetchInterval: 15_000, queryFn: async () => {
    const directory = await supabase.rpc('mygrowth_training_directory');
    if (directory.error) throw directory.error;
    const list = await supabase.rpc('mygrowth_field_coaching_records');
    if (list.error) throw list.error;
    const appointed = await supabase.rpc('mygrowth_trainer_options');
    if (appointed.error) throw appointed.error;
    return { staff: directory.data ?? [], list: list.data ?? [], appointed: appointed.data ?? [] };
  }});
  const save = useMutation({ mutationFn: async () => {
    const input = { ...form, minutes: Number(form.minutes) };
    const issue = coachingRecordIssue(input);
    if (issue) throw new Error(issue);
    const { data, error } = await supabase.rpc('mygrowth_record_field_coaching', { _request_id: form.requestId, _branch_id: form.branch, _trainer_id: form.trainer, _title: form.title, _coached_on: form.date, _started_time: form.time, _location: form.location, _actual_minutes: input.minutes, _content: form.content, _result: form.result, _target_ids: form.targets });
    if (error) throw error;
    return data;
  }, onSuccess: async id => {
    await client.invalidateQueries({ queryKey: key });
    setSelected(id); setEditing(false); setForm(blank()); setNotice(k('코칭 기록을 저장했습니다. 코칭받은 직원의 기록에 바로 나타납니다.'));
  }, onError: (e: Error) => setNotice(e.message === 'future' ? k('아직 진행하지 않은 일시입니다. 실제로 진행한 날짜와 시작 시각을 입력해 주십시오.') : e.message === 'required' ? k('필수 항목을 모두 입력해 주십시오.') : k('저장하지 못했습니다. 현재 담당 범위와 입력을 확인한 뒤 다시 저장해 주십시오.')) });

  const data = query.isError ? undefined : query.data;
  const trainers = mergeTrainers(data?.staff ?? [], data?.appointed ?? []);
  const branches = [...new Map(trainers.map(s => [s.branch_id, s])).values()];
  const branchTrainers = trainers.filter(s => s.branch_id === form.branch);
  const staff = (data?.staff ?? []).filter(s => s.branch_id === form.branch);
  const filtered = staff.filter(s => s.full_name.includes(search.trim()));
  const detail = data?.list.find(t => t.id === selected);
  const today = seoulNow().date;
  const start = () => {
    const only = branches.length === 1 ? branches[0].branch_id : '';
    const mine = trainers.filter(s => s.branch_id === only);
    setForm({ ...blank(), branch: only, trainer: mine.length === 1 ? mine[0].user_id : '' });
    setEditing(true); setNotice(''); setSearch('');
  };
  const when = (t: { training_date: string; started_time: string | null }) => t.started_time ? `${t.training_date} ${t.started_time.slice(0, 5)}` : t.training_date;
  const modeBadge = (post: boolean) => <span className={`inline-block shrink-0 rounded-full px-2 py-1 text-xs font-medium ${post ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'}`}>{post ? k('진행 후 기록') : k('예정 등록 (이전 방식)')}</span>;

  return <section className="min-w-0 space-y-6">
    <header className="flex min-w-0 flex-wrap items-center justify-between gap-4 border-b-2 border-border/80 pb-4">
      <div className="min-w-0">
        <h1 className="flex min-w-0 items-center gap-2 text-xl font-semibold sm:text-2xl"><ClipboardPen className="h-6 w-6 shrink-0" />{k('필드 코칭')}</h1>
        <p className="mt-1 text-muted-foreground">{k('필드 코칭 · 진행한 뒤 기록')}</p>
      </div>
      {!editing && !selected && trainers.length > 0 && <Button onClick={start}><Plus className="h-4 w-4" />{k('코칭 기록 작성')}</Button>}
    </header>
    {learnerArea && <nav aria-label={k('코칭 유형')} className="flex min-w-0 gap-2">
      <Button asChild><Link to="/my-growth/workspace/coaching">{k('필드 코칭')}</Link></Button>
      <Button asChild variant="outline"><Link to="/my-growth/workspace/manager-coaching">{k('스토어매니저 필드 코칭')}</Link></Button>
    </nav>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {query.isLoading ? <p className="flex min-w-0 items-center gap-2 py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />{k('불러오는 중입니다.')}</p>
    : query.isError ? <div role="alert" className="space-y-3"><p>{k('코칭 기록과 담당 범위를 확인하지 못했습니다.')}</p><Button variant="outline" onClick={() => void query.refetch()}>{k('다시 확인')}</Button></div>
    : editing ? <form className="space-y-8" onSubmit={e => { e.preventDefault(); setNotice(''); save.mutate(); }}>
      <p className="rounded-md bg-secondary/60 p-4 text-sm text-muted-foreground">{k('실제로 진행한 코칭만 기록합니다. 사전 계획이나 예정 등록은 필요하지 않습니다.')}</p>
      <fieldset disabled={save.isPending} className="min-w-0 space-y-8">
        <div className="grid min-w-0 gap-5 sm:grid-cols-2">
          <div className="min-w-0 space-y-2 sm:col-span-2"><Label htmlFor="record-title">{k('코칭 주제')}</Label><Input id="record-title" required maxLength={200} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-branch">{k('지점')}</Label><select id="record-branch" required className={selectClass} value={form.branch} onChange={e => { const next = trainers.filter(s => s.branch_id === e.target.value); setForm({ ...form, branch: e.target.value, trainer: next.length === 1 ? next[0].user_id : '', targets: [] }); setSearch(''); }}><option value="">{k('지점 선택')}</option>{branches.map(s => <option key={s.branch_id} value={s.branch_id}>{s.branch_name}</option>)}</select></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-trainer">{k('코칭한 트레이너')}</Label><select id="record-trainer" required className={selectClass} value={form.trainer} onChange={e => setForm({ ...form, trainer: e.target.value })}><option value="">{k('담당자 선택')}</option>{branchTrainers.map(s => <option key={s.user_id} value={s.user_id}>{s.full_name}</option>)}</select></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-date">{k('실제 진행 날짜')}</Label><Input id="record-date" type="date" required max={today} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-time">{k('시작 시각')}</Label><Input id="record-time" type="time" required value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} /></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-minutes">{k('실제 진행 시간 (분)')}</Label><Input id="record-minutes" type="number" inputMode="numeric" required min={1} max={1440} step={1} value={form.minutes} onChange={e => setForm({ ...form, minutes: e.target.value })} /></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-location">{k('코칭 장소')}</Label><Input id="record-location" required maxLength={300} value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} /></div>
        </div>
        <div className="min-w-0 space-y-4">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">{k('코칭받은 직원')} <span className="text-muted-foreground">{form.targets.length}{k('명 선택')}</span></h2></div>
          <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label={k('코칭받은 직원 검색')} placeholder={k('직원 이름 검색')} className="pl-9" value={search} onChange={e => setSearch(e.target.value)} /></div>
          {!form.branch ? <p className="py-4 text-sm text-muted-foreground">{k('지점을 선택해 주십시오.')}</p> : filtered.length === 0 ? <p className="py-4 text-sm text-muted-foreground">{k('해당 직원이 없습니다.')}</p> : <ul>{filtered.map(s => <li key={s.user_id} className="border-b-2 border-border/80 py-4"><label className="flex min-w-0 cursor-pointer items-center gap-3"><Checkbox aria-label={k('{{name}} 선택', { name: s.full_name })} checked={form.targets.includes(s.user_id)} onCheckedChange={checked => setForm({ ...form, targets: checked ? [...new Set([...form.targets, s.user_id])] : form.targets.filter(id => id !== s.user_id) })} /><span className="min-w-0 break-words">{s.full_name}</span></label></li>)}</ul>}
        </div>
        <div className="grid min-w-0 gap-5">
          <div className="min-w-0 space-y-2"><Label htmlFor="record-content">{k('코칭 내용')}</Label><p className="text-xs text-muted-foreground">{k('무엇을 보고 어떤 코칭을 했는지 적습니다.')}</p><Textarea id="record-content" required maxLength={5000} rows={4} value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} /></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-result">{k('코칭 결과')}</Label><p className="text-xs text-muted-foreground">{k('이번 코칭에서 전달한 피드백과 결과를 적습니다. 직원 실행 계획의 후속 판정과는 별개입니다.')}</p><Textarea id="record-result" required maxLength={5000} rows={4} value={form.result} onChange={e => setForm({ ...form, result: e.target.value })} /></div>
        </div>
      </fieldset>
      <div className="flex min-w-0 flex-wrap justify-end gap-3"><Button type="button" variant="outline" disabled={save.isPending} onClick={() => { setEditing(false); setNotice(''); }}>{k('취소')}</Button><Button type="submit" disabled={save.isPending || form.targets.length === 0}>{save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{k('코칭 기록 저장')}</Button></div>
    </form>
    : selected ? <div className="space-y-6">
      <Button variant="ghost" onClick={() => { setSelected(undefined); setNotice(''); }}><ArrowLeft className="h-4 w-4" />{k('코칭 기록 목록')}</Button>
      {!detail ? <p>{k('코칭 기록을 확인할 수 없습니다.')}</p> : <>
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3"><h2 className="min-w-0 break-words text-xl font-semibold">{detail.title}</h2>{modeBadge(isPostRecord(detail))}</div>
        <dl className="grid gap-5 border-b-2 border-border/80 pb-6 sm:grid-cols-2">{(isPostRecord(detail)
          ? [[k('실제 진행 일시'), when(detail)], [k('실제 진행 시간'), k('{{n}}분', { n: detail.actual_minutes ?? 0 })], [k('지점'), detail.branch_name], [k('장소'), detail.location], [k('코칭한 트레이너'), detail.trainer_name], [k('코칭받은 직원'), detail.coached_names.join(', ')]]
          : [[k('일자'), detail.training_date], [k('지점'), detail.branch_name], [k('장소'), detail.location], [k('담당자'), detail.trainer_name], [k('계획 시간'), detail.planned_minutes === null ? k('미기록') : k('{{n}}분', { n: detail.planned_minutes })], [k('실제 시간'), detail.actual_minutes === null ? k('미기록') : k('{{n}}분', { n: detail.actual_minutes })]]
        ).map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 break-words">{value}</dd></div>)}</dl>
        {isPostRecord(detail) ? <>
          <section className="min-w-0 space-y-2"><h3 className="font-semibold">{k('코칭 내용')}</h3><p className="whitespace-pre-wrap break-words text-sm">{detail.coaching_content}</p></section>
          <section className="min-w-0 space-y-2"><h3 className="font-semibold">{k('코칭 결과')}</h3><p className="whitespace-pre-wrap break-words text-sm">{detail.coaching_result}</p></section>
          <p className="text-sm text-muted-foreground">{k('코칭받은 직원은 본인 화면에서 이 기록을 보고 실행 계획을 작성할 수 있습니다.')}</p>
        </> : <>
          <p className="rounded-md bg-muted/50 p-4 text-sm text-muted-foreground">{k('이전 방식으로 미리 등록한 코칭입니다. 기록은 그대로 보존하며 참석 입력도 계속할 수 있습니다.')}</p>
          {detail.summary && <section className="min-w-0 space-y-2"><h3 className="font-semibold">{k('코칭 기록')}</h3><p className="whitespace-pre-wrap break-words text-sm">{detail.summary}</p></section>}
          <TrainingAttendance key={selected} trainingId={selected} />
        </>}
      </>}
    </div>
    : data?.list.length === 0 ? <p className="py-12 text-muted-foreground">{k('아직 코칭 기록이 없습니다.')}</p>
    : <ul>{data?.list.map(t => <li key={t.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b-2 border-border/80 py-5">
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2"><h2 className="min-w-0 break-words font-semibold">{t.title}</h2>{modeBadge(isPostRecord(t))}</div>
        <p className="mt-1 break-words text-sm text-muted-foreground">{when(t)}{isPostRecord(t) && t.actual_minutes !== null ? ` · ${k('{{n}}분', { n: t.actual_minutes })}` : ''} · {t.branch_name} · {t.trainer_name}</p>
        <p className="mt-1 break-words text-sm text-muted-foreground">{k('코칭받은 직원')}: {t.coached_names.join(', ')}</p>
      </div>
      <Button variant="outline" onClick={() => { setSelected(t.id); setNotice(''); }}>{k('상세 보기')}</Button>
    </li>)}</ul>}
  </section>;
}
