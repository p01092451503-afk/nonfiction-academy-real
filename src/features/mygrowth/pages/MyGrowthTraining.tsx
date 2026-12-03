import { growthText } from '@/features/mygrowth/localization';
import { useTranslation } from 'react-i18next';
import { k } from '../uiText';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { z } from 'zod';
import { useOfflineCourses } from './MyGrowthCatalog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Loader2, Plus, Save, Search, ArrowLeft } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { koreanToday, parseResultEntry } from '../resultEntry';
import TrainingAttendance from '../components/TrainingAttendance';
import TrainingMaterials from '../components/TrainingMaterials';
import RelatedOnlineCourses from '../components/RelatedOnlineCourses';
import TrainingListFilters from '../components/TrainingListFilters';
import { managementRoot } from '../roleViews';
import { useCapabilities } from '../screens/data';
import { emptyTrainingFilters, filterTrainingRecords } from '../trainingFilters';

const blank = () => ({ requestId: crypto.randomUUID(), branch: '', trainer: '', title: '', type: '', date: koreanToday(), location: '', actual: '', summary: '', observation: '', feedback: '', nextAction: '', language: 'ko', targets: [] as string[] });

export default function MyGrowthTraining({ coaching = false, manager = false, visit = false }: { coaching?: boolean; manager?: boolean; visit?: boolean }) { useTranslation();
  coaching = coaching || manager || visit;
  const path = useLocation().pathname;
  const base = path.startsWith('/my-growth') ? '/my-growth' : managementRoot(path);
  const heading = visit ? "본사 방문 코칭" : manager ? growthText("스토어매니저 필드 코칭") : coaching ? growthText("이전 현장 코칭 기록") : growthText("본사 집합 교육");
  const noun = coaching ? growthText("코칭") : growthText("교육");
  const { user } = useUser();
  const capabilities = useCapabilities(visit);
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [form, setForm] = useState(blank);
  const courseQuery = useOfflineCourses(base !== '/my-growth' && !coaching);
  const courses = (courseQuery.data ?? []).filter(c => c.active);
  const [search, setSearch] = useState('');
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
      z.object({ title: z.string().trim().min(1).max(200), location: z.string().trim().min(1).max(300), observation: z.string().max(5000), feedback: z.string().max(5000), nextAction: z.string().max(5000) }).parse(form);
    }
    if (manager || visit) z.object({ feedback: z.string().trim().min(1).max(5000) }).parse(form);
    const entry = parseResultEntry(form.date, form.actual);
    const common = { _request_id: form.requestId, _branch_id: form.branch, _trainer_id: form.trainer, _title: form.title, _training_date: entry.date, _location: form.location, _actual_minutes: entry.actual, _target_ids: form.targets };
    const result = visit
      ? await supabase.rpc('mygrowth_record_visit_coaching_result', { ...common, _observation: form.observation, _feedback: form.feedback, _next_action: form.nextAction })
      : manager
      ? await supabase.rpc('mygrowth_record_coaching_result', { ...common, _observation: form.observation, _feedback: form.feedback, _next_action: form.nextAction, _original_language: form.language })
      : await supabase.rpc('mygrowth_record_training_result', { ...common, _training_type: form.type, _summary: form.summary });
    const { data, error } = result;
    if (error) throw error;
    return data;
  }, onSuccess: async id => { await client.invalidateQueries({ queryKey: key }); await client.invalidateQueries({ queryKey: ['mygrowth-screen'] }); await client.invalidateQueries({ queryKey: ['mygrowth-time-report'] }); setSelected(id); setEditing(false); setForm(blank()); setNotice(growthText("결과와 실제 참석 내역을 저장했습니다.")); }, onError: () => setNotice(growthText("저장하지 못했습니다. 현재 담당 범위와 입력을 확인한 뒤 다시 저장해 주십시오.")) });
  const data = query.isError ? undefined : query.data;
  const trainers = (data?.staff ?? []).filter(s => s.is_trainer && (!visit || capabilities.data?.administrator || s.user_id === user?.id));
  const branches = [...new Map(trainers.map(s => [s.branch_id, s])).values()];
  const staff = (data?.staff ?? []).filter(s => s.branch_id === form.branch && (coaching || !s.is_trainer));
  const filtered = staff.filter(s => s.full_name.includes(search.trim()));
  const detail = data?.list.find(t => t.id === selected);
  const visibleRecords = filterTrainingRecords(data?.list ?? [], listFilters);
  const listBranches = [...new Set((data?.list ?? []).map(record => record.branch_name))].sort();
  const field = (name: 'title'|'type'|'date'|'location'|'actual', label: string, type = 'text', required = true) => <div className="min-w-0 space-y-2"><Label htmlFor={`training-${name}`}>{label}</Label><Input id={`training-${name}`} type={type} required={required} min={name === 'actual' ? 1 : undefined} max={name === 'date' ? koreanToday() : name === 'actual' ? 2147483647 : undefined} maxLength={name === 'title' ? 200 : name === 'location' ? 300 : undefined} step={type === 'number' ? 1 : undefined} value={form[name]} onChange={e => setForm({ ...form, [name]: e.target.value })} /></div>;
  return <section className="min-w-0 space-y-6">
    <header className="border-b-2 border-border/80 pb-4 flex min-w-0 flex-wrap items-center justify-between gap-4"><div className="min-w-0"><h1 className="flex min-w-0 items-center gap-2 text-xl sm:text-2xl font-semibold"><GraduationCap className="h-6 w-6 shrink-0" />{heading}</h1><p className="text-muted-foreground mt-1">{visit ? "본사 트레이너 · 매장 방문 코칭 결과" : manager ? growthText("스토어매니저 · 본인 매장 직원 코칭") : coaching ? growthText("필드 코칭 · 참석 관리") : growthText("본사 트레이너 · 집합 교육 · 참석 관리")}</p></div>{!editing && !selected && (!coaching || manager || visit) && trainers.length > 0 && <Button onClick={() => { setEditing(true); setNotice(''); setForm(blank()); setSearch(''); }}><Plus className="h-4 w-4" />{noun} {growthText("결과 등록")}</Button>}</header>
    {coaching && base === '/my-growth' && <nav aria-label={growthText("코칭 유형")} className="flex min-w-0 gap-2"><Button asChild variant={manager ? 'outline' : 'default'}><Link to={`${base}/workspace/coaching`}>{growthText("이전 현장 코칭 기록")}</Link></Button><Button asChild variant={manager ? 'default' : 'outline'}><Link to="/my-growth/workspace/manager-coaching">{growthText("스토어매니저 필드 코칭")}</Link></Button></nav>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {query.isLoading ? <p className="flex min-w-0 items-center gap-2 py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />{growthText("불러오는 중입니다.")}</p> : query.isError ? <div role="alert"><p>{noun}{growthText("과 담당 범위를 확인하지 못했습니다.")}</p><Button variant="outline" onClick={() => void query.refetch()}>{growthText("다시 확인")}</Button></div> : editing ? <form className="space-y-8" onSubmit={e => { e.preventDefault(); setNotice(''); save.mutate(); }}>
      <fieldset disabled={save.isPending} className="space-y-8 min-w-0">
        <div className="grid sm:grid-cols-2 gap-5 min-w-0">
          {field('title', `${noun} ${growthText("제목")}`)}{!coaching && field('type', growthText("교육 유형"))}
          {courses.length > 0 && <div className="space-y-2 min-w-0"><Label htmlFor="training-course">{growthText("교육 과정 불러오기 · 선택")}</Label><select id="training-course" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" defaultValue="" onChange={e => { const c = courses.find(x => x.id === e.target.value); if (c) setForm(f => ({ ...f, title: c.title, type: c.training_type })); }}><option value="">{growthText("직접 입력")}</option>{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>}<div className="space-y-2 min-w-0"><Label htmlFor="training-branch">{growthText("지점")}</Label><select id="training-branch" required className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.branch} onChange={e => { setForm({ ...form, branch: e.target.value, trainer: '', targets: [] }); setSearch(''); }}><option value="">{growthText("지점 선택")}</option>{branches.map(s => <option key={s.branch_id} value={s.branch_id}>{s.branch_name}</option>)}</select></div>
          <div className="space-y-2 min-w-0"><Label htmlFor="training-trainer">{noun} {growthText("담당자")}</Label><select id="training-trainer" required className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.trainer} onChange={e => setForm({ ...form, trainer: e.target.value })}><option value="">{growthText("담당자 선택")}</option>{trainers.filter(s => s.branch_id === form.branch).map(s => <option key={s.user_id} value={s.user_id}>{s.full_name}</option>)}</select></div>
          {manager && <div className="min-w-0 space-y-2"><Label htmlFor="coaching-language">{growthText("원문 언어")}</Label><select id="coaching-language" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.language} onChange={e => setForm({ ...form, language: e.target.value })}>{[['ko', growthText("한국어")], ['en', growthText("영어")], ['ja', growthText("일본어")], ['zh', growthText("중국어")], ['yue', growthText("광동어")]].map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></div>}
          {field('date', `${noun} ${growthText("일자")}`, 'date')}{field('location', `${noun} ${growthText("장소")}`)}{field('actual', growthText("실제 진행 시간 (분)"), 'number')}
        </div>
        {coaching ? <div className="grid min-w-0 gap-5">{(['observation', 'feedback', 'nextAction'] as const).map((name, i) => <div key={name} className="space-y-2 min-w-0"><Label htmlFor={`coaching-${name}`}>{(manager ? [growthText("관찰"), growthText("스토어매니저 피드백"), growthText("다음 실행")] : [growthText("현장 관찰"), visit ? "트레이너 피드백" : growthText("피드백"), growthText("다음 실행")])[i]}{(manager || visit) && name === 'feedback' ? '' : growthText("· 선택")}</Label><Textarea required={(manager || visit) && name === 'feedback'} id={`coaching-${name}`} maxLength={5000} value={form[name]} onChange={e => setForm({ ...form, [name]: e.target.value })} rows={3} /></div>)}</div> : <div className="space-y-2"><Label htmlFor="training-summary">{growthText("교육 핵심 정리 · 선택")}</Label><Textarea id="training-summary" value={form.summary} onChange={e => setForm({ ...form, summary: e.target.value })} rows={4} /></div>}
        <div className="space-y-4 min-w-0"><div className="flex min-w-0 flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">{growthText("실제 참석 직원")}<span className="text-muted-foreground">{form.targets.length}{growthText("명 선택")}</span></h2><Button type="button" variant="outline" disabled={!filtered.length} onClick={() => setForm({ ...form, targets: [...new Set([...form.targets, ...filtered.map(s => s.user_id)])] })}>{growthText("검색 결과 전체 선택")}</Button></div><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label={growthText("참석 직원 검색")} placeholder={growthText("직원 이름 검색")} className="pl-9" value={search} onChange={e => setSearch(e.target.value)} /></div>
          {!form.branch ? <p className="text-sm text-muted-foreground py-4">{growthText("지점을 선택해 주십시오.")}</p> : filtered.length === 0 ? <p className="text-sm text-muted-foreground py-4">{growthText("해당 직원이 없습니다.")}</p> : <ul>{filtered.map(s => <li key={s.user_id} className="border-b-2 border-border/80 py-4"><label className="flex min-w-0 items-center gap-3 cursor-pointer"><Checkbox aria-label={`${s.full_name} ${growthText("선택")}`} checked={form.targets.includes(s.user_id)} onCheckedChange={checked => setForm({ ...form, targets: checked ? [...new Set([...form.targets, s.user_id])] : form.targets.filter(id => id !== s.user_id) })} /><span className="min-w-0 break-words">{s.full_name}</span></label></li>)}</ul>}
        </div>
      </fieldset><div className="flex min-w-0 justify-end gap-3"><Button type="button" variant="outline" disabled={save.isPending} onClick={() => setEditing(false)}>{growthText("취소")}</Button><Button type="submit" disabled={save.isPending || form.targets.length === 0}>{save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{noun} {growthText("결과 저장")}</Button></div>
    </form> : selected ? <div className="space-y-6"><Button variant="ghost" onClick={() => setSelected(undefined)}><ArrowLeft className="h-4 w-4" />{noun} {growthText("목록")}</Button>{!detail ? <p>{noun}{growthText("을 확인할 수 없습니다.")}</p> : <><h2 className="text-xl font-semibold break-words">{detail.title}</h2><dl className="grid sm:grid-cols-2 gap-5">{[[`${noun} ${growthText("유형")}`, detail.training_type], [growthText("일자"), detail.training_date], [growthText("지점"), detail.branch_name], [growthText("장소"), detail.location], [growthText("담당자"), detail.trainer_name], [growthText("실제 시간"), detail.actual_minutes === null ? growthText("미기록") : `${detail.actual_minutes}${growthText("분")}`]].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 break-words">{value}</dd></div>)}</dl>{detail.summary && <div><h3 className="font-semibold">{coaching ? growthText("코칭 기록") : growthText("교육 핵심 정리")}</h3><p className="whitespace-pre-wrap break-words mt-2">{detail.summary}</p></div>}<TrainingAttendance key={selected} trainingId={selected} kind={manager ? "manager" : coaching ? "field" : "education"} />{!coaching && <><TrainingMaterials key={`materials-${selected}`} trainingId={selected} editable/><RelatedOnlineCourses key={`related-${selected}`} trainingId={selected} editable/></>}</>}</div> : <div className="min-w-0 space-y-4"><TrainingListFilters value={listFilters} onChange={setListFilters} branches={listBranches} count={visibleRecords.length} total={data?.list.length ?? 0}/>{visibleRecords.length === 0 ? <p className="py-12 text-muted-foreground">{growthText(data?.list.length === 0 ? "등록된" : "검색 조건에 맞는 기록이 없습니다.")}{data?.list.length === 0 && <>{noun}{growthText("이 없습니다.")}</>}</p> : <ul aria-label={growthText("교육·코칭 검색")}>{visibleRecords.map(t => <li key={t.id} className="border-b-2 border-border/80 py-5 flex min-w-0 flex-wrap items-center justify-between gap-3"><div className="min-w-0 flex-1"><h2 className="font-semibold break-words">{t.title}</h2><p className="text-sm text-muted-foreground mt-1 break-words">{t.training_date} · {t.branch_name} · {t.trainer_name} {growthText("· 참석 대상")}{t.target_count}{growthText("명")}</p></div><Button variant="outline" onClick={() => { setSelected(t.id); setNotice(''); }}>{growthText("상세 보기")}</Button></li>)}</ul>}</div>}
  </section>;
}
