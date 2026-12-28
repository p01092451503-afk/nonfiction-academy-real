import { k } from '../uiText';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, ClipboardPen, Loader2, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import CoachingEditor from '../components/CoachingEditor';
import CoachingText from '../components/CoachingText';
import TrainingAttendance from '../components/TrainingAttendance';
import LightItemsEditor from '../components/LightItemsEditor';
import CoachingItems from '../components/CoachingItems';
import { filledItems, focusLabel, incompleteItems, lightPayload, type LightItem } from '../lightItems';
import { coachingRecordIssue, isPostRecord, seoulNow } from '../coachingRecord';
import { mergeTrainers } from '../trainerOptions';
import { FormActionBar, QuickPicks, SaveConfirm, StaffPicker, missingItems, touchArea } from '../components/CoachingFormParts';

const blank = () => ({ requestId: crypto.randomUUID(), branch: '', trainer: '', title: '', date: '', time: '', location: '', minutes: '', content: '', result: '', targets: [] as string[], items: [] as LightItem[] });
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
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState('');
  const key = ['mygrowth-field-coaching-records', user?.id];
  const query = useQuery({ queryKey: key, enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false, refetchInterval: 15_000, queryFn: async () => {
    const directory = await supabase.rpc('mygrowth_training_directory');
    if (directory.error) throw directory.error;
    const list = await supabase.rpc('mygrowth_field_coaching_records');
    if (list.error) throw list.error;
    const appointed = await supabase.rpc('mygrowth_trainer_options');
    if (appointed.error) throw appointed.error;
    const focus = await supabase.rpc('mygrowth_coaching_focus');
    if (focus.error) throw focus.error;
    return { staff: directory.data ?? [], list: list.data ?? [], appointed: appointed.data ?? [], focus: focus.data ?? [] };
  }});
  const save = useMutation({ mutationFn: async () => {
    const input = { ...form, minutes: Number(form.minutes) };
    const issue = coachingRecordIssue(input);
    if (issue) throw new Error(issue);
    if (incompleteItems(form.items).length) throw new Error('items');
    const { data, error } = await supabase.rpc('mygrowth_record_field_coaching_items', { _request_id: form.requestId, _branch_id: form.branch, _trainer_id: form.trainer, _title: form.title, _coached_on: form.date, _started_time: form.time, _location: form.location, _actual_minutes: input.minutes, _content: form.content, _result: form.result, _target_ids: form.targets, _items: lightPayload(form.items) });
    if (error) throw error;
    return data;
  }, onSuccess: async id => {
    await client.invalidateQueries({ queryKey: key });
    setSelected(id); setEditing(false); setForm(blank()); setNotice(k('코칭 기록을 저장했습니다. 코칭받은 직원의 기록에 바로 나타납니다.'));
  }, onError: (e: Error) => setNotice(issueText(e.message)) });
  const issueText = (issue: string) => issue === 'items' ? k('Keep·Problem 은 단계·관찰 행동·코칭 피드백을, Try 는 단계·실천할 행동을 모두 입력해 주십시오.') : issue === 'future' ? k('아직 진행하지 않은 일시입니다. 실제로 진행한 날짜와 시작 시각을 입력해 주십시오.') : issue === 'required' ? k('필수 항목을 모두 입력해 주십시오.') : k('저장하지 못했습니다. 현재 담당 범위와 입력을 확인한 뒤 다시 저장해 주십시오.');

  const data = query.isError ? undefined : query.data;
  const trainers = mergeTrainers(data?.staff ?? [], data?.appointed ?? []);
  const branches = [...new Map(trainers.map(s => [s.branch_id, s])).values()];
  const branchTrainers = trainers.filter(s => s.branch_id === form.branch);
  // 본사 트레이너는 지점마다 담당자 후보로만 내려오므로 코칭받은 직원 목록에는 넣지 않는다.
  const staff = (data?.staff ?? []).filter(s => s.branch_id === form.branch && !s.is_trainer && s.user_id !== form.trainer);
  const detail = data?.list.find(t => t.id === selected);
  const now = seoulNow();
  const today = now.date;
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const dirty = Boolean(form.title || form.date || form.time || form.minutes || form.location || form.content || form.result || form.targets.length || filledItems(form.items).length);
  const missing = missingItems([[k('코칭 주제'), Boolean(form.title.trim())], [k('지점'), Boolean(form.branch)], [k('코칭한 트레이너'), Boolean(form.trainer)], [k('실제 진행 날짜'), Boolean(form.date)], [k('시작 시각'), Boolean(form.time)], [k('실제 진행 시간 (분)'), Number(form.minutes) >= 1], [k('코칭 장소'), Boolean(form.location.trim())], [k('코칭받은 직원'), form.targets.length > 0], [k('코칭 내용'), Boolean(form.content.trim())], [k('코칭 결과'), Boolean(form.result.trim())]]);
  const submit = () => {
    const issue = coachingRecordIssue({ ...form, minutes: Number(form.minutes) }) ?? (incompleteItems(form.items).length ? 'items' : null);
    if (issue) { setNotice(issueText(issue)); return; }
    setNotice(''); setConfirming(true);
  };
  const start = () => {
    const only = branches.length === 1 ? branches[0].branch_id : '';
    const mine = trainers.filter(s => s.branch_id === only);
    setForm({ ...blank(), branch: only, trainer: mine.length === 1 ? mine[0].user_id : '' });
    setEditing(true); setNotice('');
  };
  const when = (t: { training_date: string; started_time: string | null }) => t.started_time ? `${t.training_date} ${t.started_time.slice(0, 5)}` : t.training_date;
  const modeBadge = (post: boolean) => <span className={`inline-block shrink-0 rounded-full px-2 py-1 text-xs font-medium ${post ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'}`}>{post ? k('진행 후 기록') : k('예정 등록')}</span>;

  return <section className={`${touchArea} min-w-0 space-y-6`}>
    <header className="flex min-w-0 flex-wrap items-center justify-between gap-4 border-b-2 border-border/80 pb-4">
      <div className="min-w-0">
        <h1 className="flex min-w-0 items-center gap-2 text-xl font-semibold sm:text-2xl"><ClipboardPen className="h-6 w-6 shrink-0" />{k('트레이너 코칭')}</h1>
        <p className="mt-1 text-muted-foreground">{k('트레이너 코칭 · 진행한 뒤 기록')}</p>
      </div>
      {!editing && !selected && trainers.length > 0 && <Button className="h-12 w-full text-base sm:h-10 sm:w-auto sm:text-sm" onClick={start}><Plus className="h-5 w-5" />{k('코칭 기록 작성')}</Button>}
    </header>
    {learnerArea && <nav aria-label={k('코칭 유형')} className="flex min-w-0 gap-2">
      <Button asChild><Link to="/my-growth/workspace/coaching">{k('트레이너 코칭')}</Link></Button>
      <Button asChild variant="outline"><Link to="/my-growth/workspace/manager-coaching">{k('스토어매니저 코칭')}</Link></Button>
    </nav>}
    {notice && !editing && <p role="status" className="rounded-md bg-success/10 p-4 text-sm">{notice}</p>}
    {query.isLoading ? <p className="flex min-w-0 items-center gap-2 py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />{k('불러오는 중입니다.')}</p>
    : query.isError ? <div role="alert" className="space-y-3"><p>{k('코칭 기록과 담당 범위를 확인하지 못했습니다.')}</p><Button variant="outline" onClick={() => void query.refetch()}>{k('다시 확인')}</Button></div>
    : editing ? <form className="space-y-8" noValidate onSubmit={e => { e.preventDefault(); submit(); }}>
      <p className="rounded-md bg-secondary/60 p-4 text-sm text-muted-foreground">{k('실제로 진행한 코칭만 기록합니다. 사전 계획이나 예정 등록은 필요하지 않습니다.')}</p>
      <fieldset disabled={save.isPending} className="min-w-0 space-y-8">
        <div className="grid min-w-0 gap-5 sm:grid-cols-2">
          <div className="min-w-0 space-y-2 sm:col-span-2"><Label htmlFor="record-title">{k('코칭 주제')}</Label><Input id="record-title" required maxLength={200} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-branch">{k('지점')}</Label><select id="record-branch" required className={selectClass} value={form.branch} onChange={e => { const next = trainers.filter(s => s.branch_id === e.target.value); setForm({ ...form, branch: e.target.value, trainer: next.length === 1 ? next[0].user_id : '', targets: [] }); }}><option value="">{k('지점 선택')}</option>{branches.map(s => <option key={s.branch_id} value={s.branch_id}>{s.branch_name}</option>)}</select></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-trainer">{k('코칭한 트레이너')}</Label><select id="record-trainer" required className={selectClass} value={form.trainer} onChange={e => setForm({ ...form, trainer: e.target.value })}><option value="">{k('담당자 선택')}</option>{branchTrainers.map(s => <option key={s.user_id} value={s.user_id}>{s.full_name}</option>)}</select></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-date">{k('실제 진행 날짜')}</Label><Input id="record-date" type="date" required max={today} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /><QuickPicks label={k('날짜 빠른 선택')} value={form.date} onPick={date => setForm({ ...form, date })} options={[{ label: k('오늘'), value: today }, { label: k('어제'), value: yesterday }]} /></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-time">{k('시작 시각')}</Label><Input id="record-time" type="time" required value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} /><QuickPicks label={k('시작 시각 빠른 선택')} value="" onPick={() => setForm({ ...form, date: form.date || today, time: seoulNow().time })} options={[{ label: k('지금'), value: 'now' }]} /></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-minutes">{k('실제 진행 시간 (분)')}</Label><Input id="record-minutes" type="number" inputMode="numeric" required min={1} max={1440} step={1} value={form.minutes} onChange={e => setForm({ ...form, minutes: e.target.value })} /><QuickPicks label={k('진행 시간 빠른 선택')} value={form.minutes} onPick={minutes => setForm({ ...form, minutes })} options={['10', '20', '30', '45', '60', '90'].map(n => ({ label: k('{{n}}분', { n }), value: n }))} /></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-location">{k('코칭 장소')}</Label><Input id="record-location" required maxLength={300} value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} /></div>
        </div>
        <StaffPicker key={form.branch} title={k('코칭받은 직원')} staff={staff} selected={form.targets} onChange={targets => setForm({ ...form, targets })} branchChosen={Boolean(form.branch)} />
        <div className="grid min-w-0 gap-5">
          <h3 className="text-lg font-semibold">{k('관찰 및 코칭 기록')}</h3>
          <LightItemsEditor items={form.items} onChange={items => setForm(f => ({ ...f, items }))} />
          <div className="min-w-0 space-y-2"><Label htmlFor="record-content">{k('코칭 내용')}</Label><p className="text-xs text-muted-foreground">{k('무엇을 보고 어떤 코칭을 했는지 적습니다.')}</p><CoachingEditor id="record-content" required maxLength={5000} rows={6} value={form.content} onChange={content => setForm({ ...form, content })} /></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="record-result">{k('코칭 결과')}</Label><p className="text-xs text-muted-foreground">{k('이번 코칭에서 전달한 피드백과 결과를 적습니다. 직원 실행 계획의 후속 판정과는 별개입니다.')}</p><CoachingEditor id="record-result" required maxLength={5000} rows={6} value={form.result} onChange={result => setForm({ ...form, result })} /></div>
        </div>
      </fieldset>
      <FormActionBar pending={save.isPending} saveLabel={k('코칭 기록 저장')} missing={missing} error={notice} dirty={dirty} onCancel={() => { setEditing(false); setNotice(''); }} />
      <SaveConfirm open={confirming} onOpenChange={setConfirming} confirmLabel={k('코칭 기록 저장')} onConfirm={() => save.mutate()} rows={[[k('코칭 주제'), form.title], [k('일시'), `${form.date} ${form.time}`], [k('진행 시간'), k('{{n}}분', { n: form.minutes })], [k('지점'), branches.find(b => b.branch_id === form.branch)?.branch_name ?? ''], [k('코칭받은 직원'), staff.filter(p => form.targets.includes(p.user_id)).map(p => p.full_name).join(', ')], ['Keep · Problem · Try', (['keep', 'problem', 'try'] as const).map(kind => lightPayload(form.items).filter(i => i.kind === kind).length).join(' · ')]]} />
    </form>
    : selected ? <div className="space-y-6">
      <Button variant="outline" className="h-12 text-base sm:h-10 sm:text-sm" onClick={() => { setSelected(undefined); setNotice(''); }}><ArrowLeft className="h-5 w-5" />{k('코칭 기록 목록')}</Button>
      {!detail ? <p>{k('코칭 기록을 확인할 수 없습니다.')}</p> : <>
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3"><h2 className="min-w-0 break-words text-xl font-semibold">{detail.title}</h2>{modeBadge(isPostRecord(detail))}</div>
        <dl className="grid gap-5 border-b-2 border-border/80 pb-6 sm:grid-cols-2">{(isPostRecord(detail)
          ? [[k('실제 진행 일시'), when(detail)], [k('실제 진행 시간'), k('{{n}}분', { n: detail.actual_minutes ?? 0 })], [k('지점'), detail.branch_name], [k('장소'), detail.location], [k('코칭한 트레이너'), detail.trainer_name], [k('코칭받은 직원'), detail.coached_names.join(', ')]]
          : [[k('일자'), detail.training_date], [k('지점'), detail.branch_name], [k('장소'), detail.location], [k('담당자'), detail.trainer_name], [k('계획 시간'), detail.planned_minutes === null ? k('미기록') : k('{{n}}분', { n: detail.planned_minutes })], [k('실제 시간'), detail.actual_minutes === null ? k('미기록') : k('{{n}}분', { n: detail.actual_minutes })]]
        ).map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 break-words">{value}</dd></div>)}</dl>
        <CoachingItems trainingId={selected} />
        {isPostRecord(detail) ? <>
          <section className="min-w-0 space-y-2"><h3 className="font-semibold">{k('코칭 내용')}</h3><CoachingText value={detail.coaching_content} /></section>
          <section className="min-w-0 space-y-2"><h3 className="font-semibold">{k('코칭 결과')}</h3><CoachingText value={detail.coaching_result} /></section>
          <p className="text-sm text-muted-foreground">{k('코칭받은 직원은 본인 화면에서 이 기록을 보고 실행 계획을 작성할 수 있습니다.')}</p>
        </> : <>
          <p className="rounded-md bg-muted/50 p-4 text-sm text-muted-foreground">{k('일정을 먼저 등록한 트레이너 코칭입니다. 기록은 그대로 보존하며 참석 입력도 계속할 수 있습니다.')}</p>
          {detail.summary && <section className="min-w-0 space-y-2"><h3 className="font-semibold">{k('코칭 기록')}</h3><CoachingText value={detail.summary} /></section>}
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
        <p className="mt-1 break-words text-sm"><span className="text-muted-foreground">{k('집중 성장 영역')}</span> <span className="font-semibold">{focusLabel(data.focus.find(f => f.training_id === t.id)?.steps ?? []) || '-'}</span></p>
      </div>
      <Button variant="outline" className="h-11 w-full sm:h-10 sm:w-auto" onClick={() => { setSelected(t.id); setNotice(''); }}>{k('상세 보기')}<ChevronRight className="h-4 w-4" /></Button>
    </li>)}</ul>}
  </section>;
}
