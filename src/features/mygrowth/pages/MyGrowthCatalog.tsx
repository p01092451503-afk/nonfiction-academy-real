import { growthText } from '@/features/mygrowth/localization';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, BookOpen, CalendarDays, CalendarPlus, FileText, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { managementRoot, OFFLINE_COURSE_MENU_LABEL } from '../roleViews';
import { QueryState } from '../screens/Shared';
import { koreanToday } from '../resultEntry';
import { k } from '../uiText';
import TrainingMaterials from '../components/TrainingMaterials';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { scheduleLabel, scheduleProblem, splitSchedules, type CourseSchedule, type ScheduleForm } from '../courseSchedule';

export type OfflineCourse = { id: string; title: string; training_type: string; default_minutes: number; description: string | null; active: boolean; default_location?: string | null; schedules?: CourseSchedule[] };
type Material = { id: string; filename: string; bytes: number; created_at: string; training_title: string; training_date: string; branch: string; uploader: string | null };

const fresh = { staleTime: 0, gcTime: 0, retry: false } as const;
export const courseKey = ['mygrowth-offline-courses'];

export function useOfflineCourses(enabled = true) {
  return useQuery({ queryKey: courseKey, ...fresh, enabled, queryFn: async () => {
    const { data, error } = await supabase.rpc('mygrowth_course_list'); if (error) throw error; return (data ?? []) as unknown as OfflineCourse[];
  } });
}

function Header({ icon: Icon, title, sub, action }: { icon: typeof BookOpen; title: string; sub: string; action?: React.ReactNode }) { useTranslation();
  return <header className="border-b-2 border-border/80 pb-4 flex min-w-0 flex-wrap items-center justify-between gap-4"><div className="min-w-0"><h1 className="flex min-w-0 items-center gap-2 text-xl sm:text-2xl font-semibold"><Icon className="h-6 w-6 shrink-0" />{title}</h1><p className="text-muted-foreground mt-1">{sub}</p></div>{action}</header>;
}
const sel = 'flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

type CourseForm = { id: string | null; title: string; type: string; minutes: string; location: string; description: string; active: boolean };

export function OfflineCourses() { const catalogPath = useLocation().pathname; const { i18n } = useTranslation();
  // 이 화면은 오프라인 교육만 다루며 온라인 강의 안내·연결은 두지 않는다. 제목은 메뉴 이름과 같게 쓴다.
  const client = useQueryClient();
  const query = useOfflineCourses();
  const today = koreanToday();
  const [form, setForm] = useState<CourseForm | null>(null);
  const [slot, setSlot] = useState<ScheduleForm | null>(null);
  const [notice, setNotice] = useState('');
  // 일정 입력 오류는 입력란 바로 아래에도 보여 준다 (휴대전화에서는 화면 위쪽 안내가 보이지 않는다).
  const [slotProblem, setSlotProblem] = useState('');
  const refresh = () => client.invalidateQueries({ queryKey: courseKey });
  const save = useMutation({ mutationFn: async () => {
    if (!form) return;
    const { error } = await supabase.rpc('mygrowth_course_save', { _id: form.id, _title: form.title, _training_type: form.type, _default_minutes: Number(form.minutes), _description: form.description, _active: form.active, _default_location: form.location });
    if (error) throw error;
  }, onSuccess: async () => { await refresh(); setForm(null); setNotice(growthText("교육 과정을 저장했습니다.")); }, onError: () => setNotice(growthText("저장하지 못했습니다. 입력을 확인해 주십시오.")) });
  const saveSlot = useMutation({ mutationFn: async () => {
    if (!slot) return;
    const { error } = await supabase.rpc('mygrowth_course_schedule_save', { _id: slot.id, _course_id: slot.courseId, _session_date: slot.date, _start_time: slot.start, _end_time: slot.end || null, _location: slot.location, _note: slot.note });
    if (error) throw error;
  }, onSuccess: async () => { await refresh(); setSlot(null); setNotice(growthText("교육 일정을 저장했습니다.")); }, onError: () => { setNotice(''); setSlotProblem(growthText("일정을 저장하지 못했습니다. 입력을 확인해 주십시오.")); } });
  const removeSlot = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.rpc('mygrowth_course_schedule_delete', { _id: id }); if (error) throw error; },
    onSuccess: async () => { await refresh(); setSlot(null); setNotice(growthText("교육 일정을 삭제했습니다.")); }, onError: () => setNotice(growthText("처리하지 못했습니다.")) });
  const slotRow = (courseId: string, s: CourseSchedule, past = false) => <li key={s.id} className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
    <div className={`min-w-0 ${past ? 'text-muted-foreground' : ''}`}>
      <p className="flex min-w-0 items-center gap-2 text-sm font-medium"><CalendarDays className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{scheduleLabel(s, i18n.language)}</span></p>
      <p className="mt-1 flex min-w-0 items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{s.location}{s.note ? ` · ${s.note}` : ''}</span></p>
    </div>
    <div className="flex shrink-0 gap-2">
      <Button variant="outline" size="sm" aria-label={`${scheduleLabel(s, i18n.language)} ${growthText("수정")}`} onClick={() => { setNotice(''); setSlotProblem(''); setSlot({ id: s.id, courseId, date: s.session_date, start: s.start_time, end: s.end_time ?? '', location: s.location, note: s.note ?? '' }); }}><Pencil className="h-4 w-4" />{growthText("수정")}</Button>
      <Button variant="outline" size="sm" aria-label={`${scheduleLabel(s, i18n.language)} ${growthText("삭제")}`} disabled={removeSlot.isPending} onClick={() => { if (window.confirm(`${scheduleLabel(s, i18n.language)}\n${growthText("이 일정을 삭제하시겠습니까?")}`)) removeSlot.mutate(s.id); }}><Trash2 className="h-4 w-4" />{growthText("삭제")}</Button>
    </div>
  </li>;
  return <div className="min-w-0 space-y-6">
    <Header icon={BookOpen} title={OFFLINE_COURSE_MENU_LABEL} sub={growthText("오프라인 교육 과정 · 장소 · 교육 일정")} action={<div className="flex min-w-0 flex-wrap gap-2"><Button asChild variant="outline"><Link to={`${managementRoot(catalogPath)}/workspace/training`}>{k('교육 결과 등록·참석 관리')}</Link></Button>{!form && <Button onClick={() => { setNotice(''); setForm({ id: null, title: '', type: '', minutes: '', location: '', description: '', active: true }); }}><Plus className="h-4 w-4" />{growthText("과정 추가")}</Button>}</div>} />
    {notice && <Alert><AlertDescription role="status">{notice}</AlertDescription></Alert>}
    {form && <form className="grid min-w-0 gap-4 border-b-2 border-border/80 pb-6" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-2"><Label htmlFor="course-title">{growthText("과정명")}</Label><Input id="course-title" required maxLength={120} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
        <div className="min-w-0 space-y-2"><Label htmlFor="course-type">{growthText("교육 유형")}</Label><Input id="course-type" required maxLength={60} placeholder={growthText("예: 집합 교육")} value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} /></div>
        <div className="min-w-0 space-y-2"><Label htmlFor="course-minutes">{growthText("기본 교육 시간 (분)")}</Label><Input id="course-minutes" type="number" min={1} max={1440} required value={form.minutes} onChange={e => setForm({ ...form, minutes: e.target.value })} /></div>
        <div className="min-w-0 space-y-2"><Label htmlFor="course-location">{growthText("기본 교육 장소 · 선택")}</Label><Input id="course-location" maxLength={300} placeholder={growthText("예: 본사 3층 교육장")} value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} /></div>
      </div>
      <div className="min-w-0 space-y-2"><Label htmlFor="course-desc">{growthText("과정 설명 · 선택")}</Label><Textarea id="course-desc" maxLength={2000} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
      <label className="flex items-center gap-2 text-sm"><Switch checked={form.active} onCheckedChange={v => setForm({ ...form, active: v })} />{growthText("운영 중")}</label>
      <div className="flex gap-2"><Button type="submit" disabled={save.isPending}>{growthText("저장")}</Button><Button type="button" variant="outline" onClick={() => setForm(null)}>{growthText("취소")}</Button></div>
    </form>}
    <section className="min-w-0"><h2 className="font-semibold">{growthText("오프라인 교육 과정")}</h2>
      <QueryState query={query}>{!query.data?.length ? <p className="py-8 text-sm text-muted-foreground">{growthText("등록된 과정이 없습니다.")}</p> : <ul>{query.data.map(c => { const { upcoming, past } = splitSchedules(c.schedules ?? [], today); return <li key={c.id} className="min-w-0 space-y-4 border-b-2 border-border/80 py-5">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0"><p className="font-medium break-words">{c.title}{!c.active && <span className="ml-2 text-xs text-muted-foreground">{growthText("운영 중지")}</span>}</p>
            <p className="text-sm text-muted-foreground break-words">{c.training_type} · {c.default_minutes}{growthText("분")}{c.description ? ` · ${c.description}` : ''}</p>
            {c.default_location && <p className="mt-1 flex min-w-0 items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{c.default_location}</span></p>}
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" size="sm" aria-label={`${c.title} ${growthText("일정 추가")}`} onClick={() => { setNotice(''); setSlotProblem(''); setSlot({ id: null, courseId: c.id, date: '', start: '', end: '', location: c.default_location ?? '', note: '' }); }}><CalendarPlus className="h-4 w-4" />{growthText("일정 추가")}</Button>
            <Button variant="outline" size="sm" aria-label={`${c.title} ${growthText("수정")}`} onClick={() => { setNotice(''); setForm({ id: c.id, title: c.title, type: c.training_type, minutes: String(c.default_minutes), location: c.default_location ?? '', description: c.description ?? '', active: c.active }); }}><Pencil className="h-4 w-4" />{growthText("수정")}</Button>
          </div>
        </div>
        {slot?.courseId === c.id && <form className="grid min-w-0 gap-4 rounded-lg bg-muted/40 p-4" onSubmit={e => { e.preventDefault(); const problem = scheduleProblem(slot); setNotice(''); setSlotProblem(problem ? growthText(problem) : ''); if (problem) return; saveSlot.mutate(); }}>
          <div className="grid min-w-0 gap-4 sm:grid-cols-3">
            <div className="min-w-0 space-y-2"><Label htmlFor="slot-date">{growthText("교육 일자")}</Label><Input id="slot-date" type="date" required value={slot.date} onChange={e => setSlot({ ...slot, date: e.target.value })} /></div>
            <div className="min-w-0 space-y-2"><Label htmlFor="slot-start">{growthText("시작 시각")}</Label><Input id="slot-start" type="time" required value={slot.start} onChange={e => setSlot({ ...slot, start: e.target.value })} /></div>
            <div className="min-w-0 space-y-2"><Label htmlFor="slot-end">{growthText("종료 시각 · 선택")}</Label><Input id="slot-end" type="time" value={slot.end} onChange={e => setSlot({ ...slot, end: e.target.value })} /></div>
          </div>
          <div className="min-w-0 space-y-2"><Label htmlFor="slot-location">{growthText("교육 장소")}</Label><Input id="slot-location" required maxLength={300} placeholder={growthText("예: 본사 3층 교육장")} value={slot.location} onChange={e => setSlot({ ...slot, location: e.target.value })} /></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="slot-note">{growthText("메모 · 선택")}</Label><Textarea id="slot-note" maxLength={1000} value={slot.note} onChange={e => setSlot({ ...slot, note: e.target.value })} /></div>
          {slotProblem && <p role="alert" className="text-sm text-destructive">{slotProblem}</p>}
          <div className="flex gap-2"><Button type="submit" disabled={saveSlot.isPending}>{growthText("일정 저장")}</Button><Button type="button" variant="outline" onClick={() => setSlot(null)}>{growthText("취소")}</Button></div>
        </form>}
        <div className="min-w-0"><h3 className="text-sm font-semibold">{growthText("교육 일정")}</h3>
          {!upcoming.length && !past.length ? <p className="py-3 text-sm text-muted-foreground">{growthText("등록된 일정이 없습니다.")}</p> : <>
            {upcoming.length > 0 && <ul className="divide-y divide-border/60">{upcoming.map(s => slotRow(c.id, s))}</ul>}
            {past.length > 0 && <details className="mt-2"><summary className="cursor-pointer py-2 text-sm text-muted-foreground">{growthText("지난 일정")} · {past.length}</summary><ul className="divide-y divide-border/60">{past.map(s => slotRow(c.id, s, true))}</ul></details>}
          </>}
        </div>
      </li>; })}</ul>}</QueryState>
    </section>
  </div>;
}

const size = (b: number) => b >= 1048576 ? `${(b / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(b / 1024))}KB`;

export function MaterialOverview() { useTranslation(); const root = managementRoot(useLocation().pathname);
  const client = useQueryClient();
  const key = ['mygrowth-material-overview'];
  const query = useQuery({ queryKey: key, ...fresh, queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_material_overview'); if (error) throw error; return (data ?? []) as unknown as Material[]; } });
  // 2026-12-08 검수 T6: 자료를 올릴 때 등록된 집합 교육에서 연관 교육을 고릅니다. 고른 교육의 직원 상세에 자료가 보입니다.
  const [related, setRelated] = useState('');
  const trainings = useQuery({ queryKey: ['mygrowth-material-trainings'], ...fresh, queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_training_list'); if (error) throw error; return data ?? []; } });
  const [notice, setNotice] = useState('');
  const archive = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.rpc('mygrowth_material_archive', { _material: id }); if (error) throw error; }, onSuccess: async () => { await client.invalidateQueries({ queryKey: key }); setNotice(growthText("교육자료를 보관 처리했습니다. 직원 화면과 내려받기에서 더 이상 보이지 않습니다.")); }, onError: () => setNotice(growthText("처리하지 못했습니다.")) });
  return <div className="min-w-0 space-y-6">
    <Header icon={FileText} title={growthText("교육자료 관리")} sub={growthText("교육별 첨부 자료 · 워드·PDF·엑셀·PPT, 파일당 50MB")} action={<Button asChild variant="outline"><Link to={`${root}/workspace/training`}>{growthText("자료 올리기 (오프라인 교육)")}</Link></Button>} />
    <section aria-label={k("자료 등록")} className="min-w-0 space-y-3 rounded-lg border border-border p-4">
      <div className="max-w-xl space-y-2"><Label htmlFor="material-related-training">{k("연관 교육")}</Label>
        <Select value={related} onValueChange={setRelated} disabled={trainings.isPending || trainings.isError || !trainings.data?.length}>
          <SelectTrigger id="material-related-training"><SelectValue placeholder={trainings.isError ? k("교육 목록을 불러오지 못했습니다.") : trainings.data && !trainings.data.length ? k("등록된 집합 교육이 없습니다.") : k("자료를 연결할 교육을 선택하십시오")} /></SelectTrigger>
          <SelectContent>{(trainings.data ?? []).map(t => <SelectItem key={t.id} value={t.id}>{t.training_date} · {t.title} · {t.branch_name}</SelectItem>)}</SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">{k("선택한 교육의 직원 상세 화면에 자료가 보입니다. 같은 지점의 미참석 직원도 볼 수 있습니다.")}</p>
      </div>
      {related && <TrainingMaterials key={related} trainingId={related} editable />}
    </section>
    {notice && <Alert><AlertDescription>{notice}</AlertDescription></Alert>}
    <QueryState query={query}>{!query.data?.length ? <p className="py-8 text-sm text-muted-foreground">{growthText("첨부된 교육자료가 없습니다.")}</p> : <ul>{query.data.map(m => <li key={m.id} className="flex min-w-0 items-center justify-between gap-3 border-b-2 border-border/80 py-4"><div className="min-w-0"><p className="font-medium break-all">{m.filename}</p><p className="text-sm text-muted-foreground break-words">{m.training_title} · {m.training_date} · {m.branch} · {size(m.bytes)}{m.uploader ? ` · ${m.uploader}` : ''}</p></div><Button variant="outline" size="sm" disabled={archive.isPending} onClick={() => { if (window.confirm(`「${m.filename}」${growthText("보관")} 처리하시겠습니까?`)) archive.mutate(m.id); }}><Archive className="h-4 w-4" />{growthText("보관")}</Button></li>)}</ul>}</QueryState>
  </div>;
}
