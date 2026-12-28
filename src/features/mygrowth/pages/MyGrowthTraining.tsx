import { growthText } from '@/features/mygrowth/localization';
import { useTranslation } from 'react-i18next';
import { k } from '../uiText';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { z } from 'zod';
import { useOfflineCourses } from './MyGrowthCatalog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Loader2, Plus, ArrowLeft, ChevronRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import CoachingEditor from '../components/CoachingEditor';
import CoachingText from '../components/CoachingText';
import { splitCoachingSummary } from '../coachingSummary';
import { MANAGER_COACHING_TITLES, MAX_SESSION_MINUTES, coachees, koreanToday, parseResultEntry, validSessionMinutes } from '../resultEntry';
import TrainingAttendance from '../components/TrainingAttendance';
import TrainingMaterials from '../components/TrainingMaterials';
import RelatedOnlineCourses from '../components/RelatedOnlineCourses';
import TrainingListFilters from '../components/TrainingListFilters';
import { managementRoot } from '../roleViews';
import { FormActionBar, QuickPicks, SaveConfirm, StaffPicker, missingItems, touchArea } from '../components/CoachingFormParts';
import { useCapabilities } from '../screens/data';
import { emptyTrainingFilters, filterTrainingRecords } from '../trainingFilters';

const blank = () => ({ requestId: crypto.randomUUID(), branch: '', trainer: '', title: '', type: '', date: koreanToday(), location: '', actual: '', summary: '', observation: '', feedback: '', nextAction: '', material: '', language: 'ko', targets: [] as string[] });

export default function MyGrowthTraining({ coaching = false, manager = false, visit = false }: { coaching?: boolean; manager?: boolean; visit?: boolean }) { useTranslation();
  coaching = coaching || manager || visit;
  const path = useLocation().pathname;
  const base = path.startsWith('/my-growth') ? '/my-growth' : managementRoot(path);
  const heading = visit ? "트레이너 코칭" : manager ? growthText("스토어매니저 코칭") : coaching ? growthText("이전 트레이너 코칭 기록") : growthText("집합 교육");
  const noun = coaching ? growthText("코칭") : growthText("교육");
  const { user } = useUser();
  const capabilities = useCapabilities(visit);
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [form, setForm] = useState(blank);
  const courseQuery = useOfflineCourses(base !== '/my-growth' && !coaching);
  const courses = (courseQuery.data ?? []).filter(c => c.active);
  const [confirming, setConfirming] = useState(false);
  const [listFilters, setListFilters] = useState(emptyTrainingFilters);
  const [notice, setNotice] = useState('');
  const key = ['mygrowth-training', visit ? 'visit' : manager ? 'manager' : coaching, user?.id];
  const query = useQuery({ queryKey: key, enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false, refetchInterval: 15_000, queryFn: async () => {
    const directory = await supabase.rpc(coaching && !visit ? 'mygrowth_manager_directory' : 'mygrowth_training_directory');
    if (directory.error) throw directory.error;
    const list = await supabase.rpc(manager ? 'mygrowth_manager_coaching_list' : coaching ? 'mygrowth_field_coaching_list' : 'mygrowth_training_list');
    if (list.error) throw list.error;
    return { staff: directory.data ?? [], list: list.data ?? [] };
  }});
  const save = useMutation({ mutationFn: async () => {
    if (coaching) {
      z.object({ title: z.string().trim().min(1).max(200), location: z.string().trim().min(1).max(300), observation: z.string().max(5000), feedback: z.string().max(5000), nextAction: z.string().max(5000), material: z.string().max(5000) }).parse(form);
    }
    if (manager || visit) z.object({ feedback: z.string().trim().min(1).max(5000) }).parse(form);
    const entry = parseResultEntry(form.date, form.actual);
    const common = { _request_id: form.requestId, _branch_id: form.branch, _trainer_id: form.trainer, _title: form.title, _training_date: entry.date, _location: form.location, _actual_minutes: entry.actual, _target_ids: form.targets };
    const result = visit
      ? await supabase.rpc('mygrowth_record_visit_coaching_result', { ...common, _observation: form.observation, _feedback: form.feedback, _next_action: form.nextAction })
      : manager
      // 2026-12-08 검수 E10·M4: 코칭 주제·코칭 내용·관련 자료. 코칭명은 3개 중 선택(2026-12-22 회신 6번).
      ? await supabase.rpc('mygrowth_record_manager_coaching', { ...common, _topic: form.observation, _content: form.feedback, _related_material: form.material, _original_language: form.language })
      : await supabase.rpc('mygrowth_record_training_result', { ...common, _training_type: form.type, _summary: form.summary });
    const { data, error } = result;
    if (error) throw error;
    return data;
  }, onSuccess: async id => { await client.invalidateQueries({ queryKey: key }); await client.invalidateQueries({ queryKey: ['mygrowth-screen'] }); await client.invalidateQueries({ queryKey: ['mygrowth-time-report'] }); setSelected(id); setEditing(false); setForm(blank()); setNotice(growthText("결과와 실제 참석 내역을 저장했습니다.")); }, onError: () => setNotice(growthText("저장하지 못했습니다. 현재 담당 범위와 입력을 확인한 뒤 다시 저장해 주십시오.")) });
  const data = query.isError ? undefined : query.data;
  const trainers = (data?.staff ?? []).filter(s => s.is_trainer && (!visit || capabilities.data?.administrator || s.user_id === user?.id));
  const branches = [...new Map(trainers.map(s => [s.branch_id, s])).values()];
  const branchStaff = (data?.staff ?? []).filter(s => s.branch_id === form.branch && (coaching || !s.is_trainer));
  const staff = coaching ? coachees(branchStaff, form.trainer) : branchStaff;
  const today = koreanToday();
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const feedbackRequired = manager || visit;
  const feedbackLabel = manager ? k("코칭 내용") : visit ? "트레이너 피드백" : growthText("피드백");
  const dirty = Boolean(form.title || form.type || form.location || form.actual || form.summary || form.observation || form.feedback || form.nextAction || form.material || form.targets.length);
  const missing = missingItems([[manager ? k('코칭명') : `${noun} ${growthText("제목")}`, Boolean(form.title.trim())], ...(!coaching ? [[growthText("교육 유형"), Boolean(form.type.trim())] as [string, boolean]] : []), [growthText("지점"), Boolean(form.branch)], [`${noun} ${growthText("담당자")}`, Boolean(form.trainer)], [`${noun} ${growthText("일자")}`, Boolean(form.date)], [`${noun} ${growthText("장소")}`, Boolean(form.location.trim())], [growthText("실제 진행 시간 (분)"), validSessionMinutes(form.actual)], ...(feedbackRequired ? [[feedbackLabel, Boolean(form.feedback.trim())] as [string, boolean]] : []), [growthText("실제 참석 직원"), form.targets.length > 0]]);
  const detail = data?.list.find(t => t.id === selected);
  const visibleRecords = filterTrainingRecords(data?.list ?? [], listFilters);
  const listBranches = [...new Set((data?.list ?? []).map(record => record.branch_name))].sort();
  const field = (name: 'title'|'type'|'date'|'location'|'actual', label: string, type = 'text', required = true) => <div className="min-w-0 space-y-2"><Label htmlFor={`training-${name}`}>{label}</Label><Input id={`training-${name}`} type={type} required={required} min={name === 'actual' ? 1 : undefined} max={name === 'date' ? koreanToday() : name === 'actual' ? MAX_SESSION_MINUTES : undefined} maxLength={name === 'title' ? 200 : name === 'location' ? 300 : undefined} step={type === 'number' ? 1 : undefined} inputMode={type === 'number' ? 'numeric' : undefined} value={form[name]} onChange={e => setForm({ ...form, [name]: e.target.value })} />{name === 'date' && <QuickPicks label={k('날짜 빠른 선택')} value={form.date} onPick={date => setForm({ ...form, date })} options={[{ label: k('오늘'), value: today }, { label: k('어제'), value: yesterday }]} />}{name === 'actual' && <QuickPicks label={k('진행 시간 빠른 선택')} value={form.actual} onPick={actual => setForm({ ...form, actual })} options={(coaching ? ['10', '20', '30', '45', '60', '90'] : ['30', '60', '90', '120', '180', '240']).map(n => ({ label: k('{{n}}분', { n }), value: n }))} />}</div>;
  return <section className={`${touchArea} min-w-0 space-y-6`}>
    <header className="border-b-2 border-border/80 pb-4 flex min-w-0 flex-wrap items-center justify-between gap-4"><div className="min-w-0"><h1 className="flex min-w-0 items-center gap-2 text-xl sm:text-2xl font-semibold"><GraduationCap className="h-6 w-6 shrink-0" />{heading}</h1><p className="text-muted-foreground mt-1">{visit ? "트레이너 · 트레이너 코칭 결과" : manager ? growthText("스토어매니저 · 본인 매장 직원 코칭") : coaching ? growthText("트레이너 코칭 · 참석 관리") : growthText("트레이너 · 집합 교육 · 참석 관리")}</p></div>{!editing && !selected && (!coaching || manager || visit) && trainers.length > 0 && <Button onClick={() => { setEditing(true); setNotice(''); setForm(blank()); }} className="h-12 w-full text-base sm:h-10 sm:w-auto sm:text-sm"><Plus className="h-5 w-5" />{noun} {growthText("결과 등록")}</Button>}</header>
        {notice && !editing && <p role="status" className="rounded-md bg-success/10 p-4 text-sm">{notice}</p>}
    {query.isLoading ? <p className="flex min-w-0 items-center gap-2 py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />{growthText("불러오는 중입니다.")}</p> : query.isError ? <div role="alert"><p>{noun}{growthText("과 담당 범위를 확인하지 못했습니다.")}</p><Button variant="outline" onClick={() => void query.refetch()}>{growthText("다시 확인")}</Button></div> : editing ? <form className="space-y-8" onSubmit={e => { e.preventDefault(); if (missing.length) { setNotice(`${k('입력이 남은 항목')} · ${missing.join(', ')}`); return; } setNotice(''); setConfirming(true); }}>
      <fieldset disabled={save.isPending} className="space-y-8 min-w-0">
        <div className="grid sm:grid-cols-2 gap-5 min-w-0">
          {manager ? <div className="min-w-0 space-y-2"><Label htmlFor="training-title">{k('코칭명')}</Label><select id="training-title" required className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}><option value="">{k('코칭명 선택')}</option>{MANAGER_COACHING_TITLES.map(title => <option key={title} value={title}>{k(title)}</option>)}</select></div> : field('title', `${noun} ${growthText("제목")}`)}{!coaching && field('type', growthText("교육 유형"))}
          {courses.length > 0 && <div className="space-y-2 min-w-0"><Label htmlFor="training-course">{growthText("교육 과정 불러오기 · 선택")}</Label><select id="training-course" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" defaultValue="" onChange={e => { const c = courses.find(x => x.id === e.target.value); if (c) setForm(f => ({ ...f, title: c.title, type: c.training_type, location: f.location || c.default_location || '' })); }}><option value="">{growthText("직접 입력")}</option>{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>}<div className="space-y-2 min-w-0"><Label htmlFor="training-branch">{growthText("지점")}</Label><select id="training-branch" required className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.branch} onChange={e => { setForm({ ...form, branch: e.target.value, trainer: '', targets: [] }); }}><option value="">{growthText("지점 선택")}</option>{branches.map(s => <option key={s.branch_id} value={s.branch_id}>{s.branch_name}</option>)}</select></div>
          <div className="space-y-2 min-w-0"><Label htmlFor="training-trainer">{noun} {growthText("담당자")}</Label><select id="training-trainer" required className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.trainer} onChange={e => setForm({ ...form, trainer: e.target.value, targets: form.targets.filter(id => id !== e.target.value) })}><option value="">{growthText("담당자 선택")}</option>{trainers.filter(s => s.branch_id === form.branch).map(s => <option key={s.user_id} value={s.user_id}>{s.full_name}</option>)}</select></div>
          {manager && <div className="min-w-0 space-y-2"><Label htmlFor="coaching-language">{growthText("원문 언어")}</Label><select id="coaching-language" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.language} onChange={e => setForm({ ...form, language: e.target.value })}>{[['ko', growthText("한국어")], ['en', growthText("영어")], ['ja', growthText("일본어")], ['zh', growthText("중국어")], ['yue', growthText("광동어")]].map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></div>}
          {field('date', `${noun} ${growthText("일자")}`, 'date')}{field('location', `${noun} ${growthText("장소")}`)}{field('actual', growthText("실제 진행 시간 (분)"), 'number')}
        </div>
        {coaching ? <div className="grid min-w-0 gap-5">{((manager ? ['observation', 'feedback', 'material'] : ['observation', 'feedback', 'nextAction']) as ('observation' | 'feedback' | 'nextAction' | 'material')[]).map((name, i) => <div key={name} className="space-y-2 min-w-0"><Label htmlFor={`coaching-${name}`}>{(manager ? [k("코칭 주제"), k("코칭 내용"), k("관련 자료")] : [growthText("현장 관찰"), visit ? "트레이너 피드백" : growthText("피드백"), growthText("다음 실행")])[i]}{(manager || visit) && name === 'feedback' ? '' : growthText("· 선택")}</Label><CoachingEditor required={(manager || visit) && name === 'feedback'} id={`coaching-${name}`} maxLength={5000} value={form[name]} onChange={value => setForm({ ...form, [name]: value })} rows={5} /></div>)}</div> : <div className="space-y-2"><Label htmlFor="training-summary">{growthText("교육 핵심 정리 · 선택")}</Label><CoachingEditor id="training-summary" value={form.summary} onChange={summary => setForm({ ...form, summary })} rows={4} /></div>}
        <StaffPicker key={form.branch} title={growthText("실제 참석 직원")} staff={staff} selected={form.targets} onChange={targets => setForm({ ...form, targets })} branchChosen={Boolean(form.branch)} allowSelectAll />
      </fieldset>
      <FormActionBar pending={save.isPending} saveLabel={<>{noun} {growthText("결과 저장")}</>} missing={missing} error={notice} dirty={dirty} onCancel={() => { setEditing(false); setNotice(''); }} />
      <SaveConfirm open={confirming} onOpenChange={setConfirming} confirmLabel={<>{noun} {growthText("결과 저장")}</>} onConfirm={() => save.mutate()} rows={[[manager ? k('코칭명') : `${noun} ${growthText("제목")}`, manager ? k(form.title) : form.title], [`${noun} ${growthText("일자")}`, form.date], [k('진행 시간'), k('{{n}}분', { n: form.actual })], [growthText("지점"), branches.find(b => b.branch_id === form.branch)?.branch_name ?? ''], [growthText("실제 참석 직원"), staff.filter(p => form.targets.includes(p.user_id)).map(p => p.full_name).join(', ')]]} />
    </form> : selected ? <div className="space-y-6"><Button variant="outline" className="h-12 text-base sm:h-10 sm:text-sm" onClick={() => setSelected(undefined)}><ArrowLeft className="h-5 w-5" />{noun} {growthText("목록")}</Button>{!detail ? <p>{noun}{growthText("을 확인할 수 없습니다.")}</p> : <><h2 className="text-xl font-semibold break-words">{detail.title}</h2><dl className="grid sm:grid-cols-2 gap-5">{[[`${noun} ${growthText("유형")}`, detail.training_type === '매니저 코칭' ? growthText("스토어매니저 코칭") : detail.training_type], [growthText("일자"), detail.training_date], [growthText("지점"), detail.branch_name], [growthText("장소"), detail.location], [growthText("담당자"), detail.trainer_name], [growthText("실제 시간"), detail.actual_minutes === null ? growthText("미기록") : `${detail.actual_minutes}${growthText("분")}`]].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 break-words">{value}</dd></div>)}</dl>{detail.summary && <div><h3 className="font-semibold">{coaching ? growthText("코칭 기록") : growthText("교육 핵심 정리")}</h3>{coaching ? <div className="mt-2 space-y-4">{splitCoachingSummary(detail.summary).map((part, i) => <div key={i} className="min-w-0">{part.label && <p className="text-sm text-muted-foreground">{growthText(part.label)}</p>}<CoachingText className="mt-1" value={part.text} /></div>)}</div> : <CoachingText className="mt-2" value={detail.summary} />}</div>}<TrainingAttendance key={selected} trainingId={selected} kind={manager ? "manager" : coaching ? "field" : "education"} />{!coaching && <><TrainingMaterials key={`materials-${selected}`} trainingId={selected} editable/><RelatedOnlineCourses key={`related-${selected}`} trainingId={selected} editable/></>}</>}</div> : <div className="min-w-0 space-y-4"><TrainingListFilters value={listFilters} onChange={setListFilters} branches={listBranches} count={visibleRecords.length} total={data?.list.length ?? 0}/>{visibleRecords.length === 0 ? <p className="py-12 text-muted-foreground">{growthText(data?.list.length === 0 ? "등록된" : "검색 조건에 맞는 기록이 없습니다.")}{data?.list.length === 0 && <> {noun}{growthText("이 없습니다.")}</>}</p> : <ul aria-label={growthText("교육·코칭 검색")}>{visibleRecords.map(t => <li key={t.id} className="border-b-2 border-border/80 py-5 flex min-w-0 flex-wrap items-center justify-between gap-3"><div className="min-w-0 flex-1"><h2 className="font-semibold break-words">{t.title}</h2><p className="text-sm text-muted-foreground mt-1 break-words">{t.training_date} · {t.branch_name} · {t.trainer_name} {growthText("· 참석 대상")}{t.target_count}{growthText("명")}</p></div><Button variant="outline" className="h-11 w-full sm:h-10 sm:w-auto" onClick={() => { setSelected(t.id); setNotice(''); }}>{growthText("상세 보기")}<ChevronRight className="h-4 w-4" /></Button></li>)}</ul>}</div>}
  </section>;
}
