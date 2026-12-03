import { growthText } from '@/features/mygrowth/localization';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, BookOpen, ExternalLink, FileText, Pencil, Plus, UserRoundCog } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { managementRoot, OFFLINE_COURSE_MENU_LABEL } from '../roleViews';
import { existingHome } from '../access';
import { useUser } from '@/contexts/UserContext';
import { QueryState } from '../screens/Shared';

export type OfflineCourse = { id: string; title: string; training_type: string; default_minutes: number; description: string | null; active: boolean };
type Instructor = { id: string; name: string; kind: 'hq' | 'external'; affiliation: string | null; course_ids: string[]; note: string | null; active: boolean };
type Senior = { user_id: string; name: string; branch: string };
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

export function OfflineCourses() { useTranslation(); const { roles } = useUser();
  // 기존 관리자 권한이 있는 계정에만 온라인 강의 관리 화면으로 가는 연결을 보여 준다 (연결 표시만, 접근은 기존 관리자 권한이 지킨다).
  const adminView = existingHome(roles ?? []) === '/admin';
  const client = useQueryClient();
  const query = useOfflineCourses();
  const [form, setForm] = useState<{ id: string | null; title: string; type: string; minutes: string; description: string; active: boolean } | null>(null);
  const [notice, setNotice] = useState('');
  const save = useMutation({ mutationFn: async () => {
    if (!form) return;
    const { error } = await supabase.rpc('mygrowth_course_save', { _id: form.id, _title: form.title, _training_type: form.type, _default_minutes: Number(form.minutes), _description: form.description, _active: form.active });
    if (error) throw error;
  }, onSuccess: async () => { await client.invalidateQueries({ queryKey: courseKey }); setForm(null); setNotice(growthText("교육 과정을 저장했습니다.")); }, onError: () => setNotice(growthText("저장하지 못했습니다. 입력을 확인해 주십시오.")) });
  return <div className="min-w-0 space-y-6">
    <Header icon={BookOpen} title={adminView ? OFFLINE_COURSE_MENU_LABEL : growthText("강의 관리")} sub={growthText("오프라인 교육 과정 · 온라인 강의")} action={!form && <Button onClick={() => setForm({ id: null, title: '', type: '', minutes: '', description: '', active: true })}><Plus className="h-4 w-4" />{growthText("과정 추가")}</Button>} />
    <section className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b-2 border-border/80 pb-4"><div className="min-w-0"><h2 className="font-semibold">{growthText("온라인 강의")}</h2><p className="text-sm text-muted-foreground">{growthText("온라인 강의는 기존 강의/평가 관리에서 그대로 관리합니다.")}</p></div>{adminView && <Button asChild variant="outline"><Link to="/admin/courses"><ExternalLink className="h-4 w-4" />{growthText("강의/평가 관리 열기")}</Link></Button>}</section>
    {notice && <Alert><AlertDescription>{notice}</AlertDescription></Alert>}
    {form && <form className="grid min-w-0 gap-4 border-b-2 border-border/80 pb-6" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
      <div className="grid min-w-0 gap-4 sm:grid-cols-3">
        <div className="min-w-0 space-y-2"><Label htmlFor="course-title">{growthText("과정명")}</Label><Input id="course-title" required maxLength={120} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
        <div className="min-w-0 space-y-2"><Label htmlFor="course-type">{growthText("교육 유형")}</Label><Input id="course-type" required maxLength={60} placeholder={growthText("예: 본사 집합 교육")} value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} /></div>
        <div className="min-w-0 space-y-2"><Label htmlFor="course-minutes">{growthText("기본 교육 시간 (분)")}</Label><Input id="course-minutes" type="number" min={1} max={1440} required value={form.minutes} onChange={e => setForm({ ...form, minutes: e.target.value })} /></div>
      </div>
      <div className="min-w-0 space-y-2"><Label htmlFor="course-desc">{growthText("과정 설명 · 선택")}</Label><Textarea id="course-desc" maxLength={2000} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
      <label className="flex items-center gap-2 text-sm"><Switch checked={form.active} onCheckedChange={v => setForm({ ...form, active: v })} />{growthText("운영 중")}</label>
      <div className="flex gap-2"><Button type="submit" disabled={save.isPending}>{growthText("저장")}</Button><Button type="button" variant="outline" onClick={() => setForm(null)}>{growthText("취소")}</Button></div>
    </form>}
    <section className="min-w-0"><h2 className="font-semibold">{growthText("오프라인 교육 과정")}</h2>
      <QueryState query={query}>{!query.data?.length ? <p className="py-8 text-sm text-muted-foreground">{growthText("등록된 과정이 없습니다.")}</p> : <ul>{query.data.map(c => <li key={c.id} className="flex min-w-0 items-center justify-between gap-3 border-b-2 border-border/80 py-4"><div className="min-w-0"><p className="font-medium break-words">{c.title}{!c.active && <span className="ml-2 text-xs text-muted-foreground">{growthText("운영 중지")}</span>}</p><p className="text-sm text-muted-foreground">{c.training_type} · {c.default_minutes}{growthText("분")}{c.description ? ` · ${c.description}` : ''}</p></div><Button variant="outline" size="sm" onClick={() => setForm({ id: c.id, title: c.title, type: c.training_type, minutes: String(c.default_minutes), description: c.description ?? '', active: c.active })}><Pencil className="h-4 w-4" />{growthText("수정")}</Button></li>)}</ul>}</QueryState>
    </section>
  </div>;
}

export function Instructors() { useTranslation(); const root = managementRoot(useLocation().pathname);
  const client = useQueryClient();
  const key = ['mygrowth-instructors'];
  const query = useQuery({ queryKey: key, ...fresh, queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_instructor_list'); if (error) throw error; return data as unknown as { seniors: Senior[]; others: Instructor[] }; } });
  const courses = useOfflineCourses();
  const [form, setForm] = useState<{ id: string | null; name: string; kind: 'hq' | 'external'; affiliation: string; courses: string[]; note: string; active: boolean } | null>(null);
  const [notice, setNotice] = useState('');
  const save = useMutation({ mutationFn: async () => {
    if (!form) return;
    const { error } = await supabase.rpc('mygrowth_instructor_save', { _id: form.id, _name: form.name, _kind: form.kind, _affiliation: form.affiliation, _course_ids: form.courses, _note: form.note, _active: form.active });
    if (error) throw error;
  }, onSuccess: async () => { await client.invalidateQueries({ queryKey: key }); setForm(null); setNotice(growthText("강사 정보를 저장했습니다.")); }, onError: () => setNotice(growthText("저장하지 못했습니다. 입력을 확인해 주십시오.")) });
  const courseName = (id: string) => courses.data?.find(c => c.id === id)?.title;
  return <div className="min-w-0 space-y-6">
    <Header icon={UserRoundCog} title={growthText("강사 관리")} sub={growthText("본사 트레이너 · 외부 강사")} action={!form && <Button onClick={() => setForm({ id: null, name: '', kind: 'hq', affiliation: '', courses: [], note: '', active: true })}><Plus className="h-4 w-4" />{growthText("강사 추가")}</Button>} />
    {notice && <Alert><AlertDescription>{notice}</AlertDescription></Alert>}
    {form && <form className="grid min-w-0 gap-4 border-b-2 border-border/80 pb-6" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
      <div className="grid min-w-0 gap-4 sm:grid-cols-3">
        <div className="min-w-0 space-y-2"><Label htmlFor="ins-name">{growthText("이름")}</Label><Input id="ins-name" required maxLength={80} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
        <div className="min-w-0 space-y-2"><Label htmlFor="ins-kind">{growthText("구분")}</Label><select id="ins-kind" className={sel} value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value as 'hq' | 'external' })}><option value="hq">{growthText("본사 강사")}</option><option value="external">{growthText("외부 강사")}</option></select></div>
        <div className="min-w-0 space-y-2"><Label htmlFor="ins-aff">{growthText("소속 · 선택")}</Label><Input id="ins-aff" maxLength={120} value={form.affiliation} onChange={e => setForm({ ...form, affiliation: e.target.value })} /></div>
      </div>
      <fieldset className="min-w-0 space-y-2"><legend className="text-sm font-medium">{growthText("담당 과정")}</legend>{!courses.data?.length ? <p className="text-sm text-muted-foreground">{growthText("먼저 강의 관리에서 오프라인 과정을 등록해 주십시오.")}</p> : <div className="flex min-w-0 flex-wrap gap-4">{courses.data.map(c => <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.courses.includes(c.id)} onChange={e => setForm({ ...form, courses: e.target.checked ? [...form.courses, c.id] : form.courses.filter(x => x !== c.id) })} />{c.title}</label>)}</div>}</fieldset>
      <div className="min-w-0 space-y-2"><Label htmlFor="ins-note">{growthText("메모 · 선택")}</Label><Textarea id="ins-note" maxLength={1000} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></div>
      <label className="flex items-center gap-2 text-sm"><Switch checked={form.active} onCheckedChange={v => setForm({ ...form, active: v })} />{growthText("활동 중")}</label>
      <div className="flex gap-2"><Button type="submit" disabled={save.isPending}>{growthText("저장")}</Button><Button type="button" variant="outline" onClick={() => setForm(null)}>{growthText("취소")}</Button></div>
    </form>}
    <QueryState query={query}>
      <section className="min-w-0"><div className="flex min-w-0 flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">{growthText("본사 교육팀 트레이너")}</h2><Button asChild variant="ghost" size="sm"><Link to={`${root}/workspace/assignments`}>{growthText("지점 담당자 지정")}</Link></Button></div>
        {!query.data?.seniors.length ? <p className="py-6 text-sm text-muted-foreground">{growthText("등록된 본사 트레이너가 없습니다.")}</p> : <ul>{query.data.seniors.map(s => <li key={s.user_id} className="border-b-2 border-border/80 py-4"><p className="font-medium">{s.name}</p><p className="text-sm text-muted-foreground">{s.branch} {growthText("· 트레이너")}</p></li>)}</ul>}
      </section>
      <section className="min-w-0 mt-8"><h2 className="font-semibold">{growthText("본사·외부 강사")}</h2>
        {!query.data?.others.length ? <p className="py-6 text-sm text-muted-foreground">{growthText("등록된 강사가 없습니다.")}</p> : <ul>{query.data.others.map(i => <li key={i.id} className="flex min-w-0 items-center justify-between gap-3 border-b-2 border-border/80 py-4"><div className="min-w-0"><p className="font-medium break-words">{i.name}{!i.active && <span className="ml-2 text-xs text-muted-foreground">{growthText("활동 중지")}</span>}</p><p className="text-sm text-muted-foreground break-words">{i.kind === 'hq' ? growthText("본사 강사") : growthText("외부 강사")}{i.affiliation ? ` · ${i.affiliation}` : ''}{i.course_ids.length ? ` · ${i.course_ids.map(courseName).filter(Boolean).join(', ')}` : ''}</p></div><Button variant="outline" size="sm" onClick={() => setForm({ id: i.id, name: i.name, kind: i.kind, affiliation: i.affiliation ?? '', courses: i.course_ids, note: i.note ?? '', active: i.active })}><Pencil className="h-4 w-4" />{growthText("수정")}</Button></li>)}</ul>}
      </section>
    </QueryState>
  </div>;
}

const size = (b: number) => b >= 1048576 ? `${(b / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(b / 1024))}KB`;

export function MaterialOverview() { useTranslation(); const root = managementRoot(useLocation().pathname);
  const client = useQueryClient();
  const key = ['mygrowth-material-overview'];
  const query = useQuery({ queryKey: key, ...fresh, queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_material_overview'); if (error) throw error; return (data ?? []) as unknown as Material[]; } });
  const [notice, setNotice] = useState('');
  const archive = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.rpc('mygrowth_material_archive', { _material: id }); if (error) throw error; }, onSuccess: async () => { await client.invalidateQueries({ queryKey: key }); setNotice(growthText("교육자료를 보관 처리했습니다. 직원 화면과 내려받기에서 더 이상 보이지 않습니다.")); }, onError: () => setNotice(growthText("처리하지 못했습니다.")) });
  return <div className="min-w-0 space-y-6">
    <Header icon={FileText} title={growthText("교육자료 관리")} sub={growthText("교육별 첨부 자료 · 워드·PDF·엑셀·PPT, 파일당 50MB")} action={<Button asChild variant="outline"><Link to={`${root}/workspace/training`}>{growthText("자료 올리기 (오프라인 교육)")}</Link></Button>} />
    {notice && <Alert><AlertDescription>{notice}</AlertDescription></Alert>}
    <QueryState query={query}>{!query.data?.length ? <p className="py-8 text-sm text-muted-foreground">{growthText("첨부된 교육자료가 없습니다.")}</p> : <ul>{query.data.map(m => <li key={m.id} className="flex min-w-0 items-center justify-between gap-3 border-b-2 border-border/80 py-4"><div className="min-w-0"><p className="font-medium break-all">{m.filename}</p><p className="text-sm text-muted-foreground break-words">{m.training_title} · {m.training_date} · {m.branch} · {size(m.bytes)}{m.uploader ? ` · ${m.uploader}` : ''}</p></div><Button variant="outline" size="sm" disabled={archive.isPending} onClick={() => { if (window.confirm(`「${m.filename}」${growthText("보관")} 처리하시겠습니까?`)) archive.mutate(m.id); }}><Archive className="h-4 w-4" />{growthText("보관")}</Button></li>)}</ul>}</QueryState>
  </div>;
}
