import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { BarChart3, Copy, Loader2, Pencil, Plus, Save } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { managementRoot } from '../roleViews';
import { k } from '../uiText';
import { growthDate } from '../localization';
import { Header, QueryState } from '../screens/Shared';
import { answerText, cleanQuestions, newQuestion, questionProblem, responseRate, SCALE, summarize, type SurveyQuestion } from '../survey';
import QuestionEditor from './QuestionEditor';
import { surveyKey, templateKey, useSurveyResults, useSurveys, useSurveyTemplates, type SurveyRow, type SurveyTemplate } from './surveyData';

type Draft = { id: string | null; training: string; template: string; title: string; description: string; questions: SurveyQuestion[]; anonymous: boolean; status: 'open' | 'closed'; locked: boolean };
const blank = (): Draft => ({ id: null, training: '', template: '', title: '', description: '', questions: [newQuestion()], anonymous: false, status: 'open', locked: false });
const saveError = (e: { code?: string; message?: string }) => e.code === '42501' ? k('저장 권한이 없습니다. 본사 교육팀 권한을 확인해 주십시오.') : e.code === '23505' ? k('이 교육에는 이미 설문이 있습니다.') : e.code === '22023' ? (e.message || k('설문 제목과 문항을 확인해 주십시오.')) : k('저장하지 못했습니다. 다시 시도해 주십시오.');

/** 집합 교육 설문 관리(2026-12-08 검수 T5): 설문 목록·생성과 템플릿 등록·수정·복제. 기존 온라인 강의용 설문과는 별개입니다. */
export default function SurveyAdmin() { useTranslation();
  const root = `${managementRoot(useLocation().pathname)}/surveys`;
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'templates' ? 'templates' : 'surveys';
  const surveys = useSurveys(); const templates = useSurveyTemplates();
  const trainings = useQuery({ queryKey: ['mygrowth-survey-trainings'], staleTime: 0, gcTime: 0, retry: false, queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_training_list'); if (error) throw error; return data ?? []; } });
  const [draft, setDraft] = useState<Draft>(); const [notice, setNotice] = useState('');
  const isTemplate = tab === 'templates';
  const refresh = async () => { await client.invalidateQueries({ queryKey: surveyKey }); await client.invalidateQueries({ queryKey: templateKey }); };
  const save = useMutation({ mutationFn: async (d: Draft) => {
    const questions = cleanQuestions(d.questions) as unknown as never;
    const { error } = isTemplate
      ? await supabase.rpc('mygrowth_survey_template_save', { _id: d.id ?? undefined, _title: d.title, _description: d.description, _questions: questions })
      : await supabase.rpc('mygrowth_survey_save', { _id: d.id ?? undefined, _training: d.training || undefined, _template: d.template || undefined, _title: d.title, _description: d.description, _questions: questions, _anonymous: d.anonymous, _status: d.status });
    if (error) throw error;
  }, onSuccess: async () => { setDraft(undefined); setNotice(isTemplate ? k('템플릿을 저장했습니다.') : k('설문을 저장했습니다.')); await refresh(); }, onError: (e: { code?: string; message?: string }) => setNotice(saveError(e)) });
  const copy = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.rpc('mygrowth_survey_template_copy', { _id: id }); if (error) throw error; }, onSuccess: async () => { setNotice(k('템플릿을 복제했습니다.')); await refresh(); }, onError: (e: { code?: string }) => setNotice(saveError(e)) });
  const toggle = useMutation({ mutationFn: async (s: SurveyRow) => { const { error } = await supabase.rpc('mygrowth_survey_save', { _id: s.id, _training: s.training_id, _template: undefined, _title: s.title, _description: s.description ?? '', _questions: s.questions as unknown as never, _anonymous: s.anonymous, _status: s.status === 'open' ? 'closed' : 'open' }); if (error) throw error; }, onSuccess: async () => { setNotice(k('설문 상태를 바꿨습니다.')); await refresh(); }, onError: (e: { code?: string }) => setNotice(saveError(e)) });
  const usedTrainings = new Set((surveys.data ?? []).map(s => s.training_id));
  const freeTrainings = (trainings.data ?? []).filter(t => !usedTrainings.has(t.id));
  const problem = draft ? (questionProblem(draft.title, draft.questions) ?? (!isTemplate && !draft.id && !draft.training ? '설문을 연결할 집합 교육을 선택해 주십시오.' : null)) : null;
  const loadTemplate = (id: string) => { const t = (templates.data ?? []).find(x => x.id === id); if (draft && t) setDraft({ ...draft, template: id, title: draft.title || t.title, description: draft.description || (t.description ?? ''), questions: t.questions.map(q => ({ ...q, options: q.options ? [...q.options] : undefined })) }); };
  const editTemplate = (t: SurveyTemplate) => { setNotice(''); setDraft({ ...blank(), id: t.id, title: t.title, description: t.description ?? '', questions: t.questions }); };
  const editSurvey = (s: SurveyRow) => { setNotice(''); setDraft({ ...blank(), id: s.id, training: s.training_id, title: s.title, description: s.description ?? '', questions: s.questions, anonymous: s.anonymous, status: s.status, locked: s.response_count > 0 }); };

  return <section className="min-w-0 space-y-6">
    <Header title={k('교육 피드백(설문)')} />
    <p className="text-sm text-muted-foreground">{k('집합 교육에 연결하는 설문입니다. 온라인 강의 설문은 기존 「설문 관리」에서 다룹니다.')}</p>
    <Tabs value={tab} onValueChange={v => { setDraft(undefined); setNotice(''); setParams(v === 'templates' ? { tab: 'templates' } : {}, { replace: true }); }}><TabsList><TabsTrigger value="surveys">{k('설문')}</TabsTrigger><TabsTrigger value="templates">{k('템플릿')}</TabsTrigger></TabsList></Tabs>
    {notice && <p role="status" className="text-sm break-words">{notice}</p>}
    {draft ? <form className="min-w-0 space-y-5 rounded-lg border border-border p-4" onSubmit={e => { e.preventDefault(); setNotice(''); if (!problem) save.mutate(draft); }}>
      <h2 className="font-semibold">{isTemplate ? (draft.id ? k('템플릿 수정') : k('템플릿 등록')) : (draft.id ? k('설문 수정') : k('설문 만들기'))}</h2>
      {!isTemplate && !draft.id && <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-2"><Label htmlFor="survey-training">{k('집합 교육')}</Label>
          <Select value={draft.training} onValueChange={training => setDraft({ ...draft, training })} disabled={!freeTrainings.length}><SelectTrigger id="survey-training"><SelectValue placeholder={trainings.isError ? k('교육 목록을 불러오지 못했습니다.') : freeTrainings.length ? k('설문을 연결할 교육을 선택하십시오') : k('설문을 연결할 수 있는 집합 교육이 없습니다.')} /></SelectTrigger><SelectContent>{freeTrainings.map(t => <SelectItem key={t.id} value={t.id}>{t.training_date} · {t.title} · {t.branch_name}</SelectItem>)}</SelectContent></Select></div>
        <div className="min-w-0 space-y-2"><Label htmlFor="survey-template">{k('템플릿 불러오기 · 선택')}</Label>
          <Select value={draft.template} onValueChange={loadTemplate} disabled={!(templates.data ?? []).length}><SelectTrigger id="survey-template"><SelectValue placeholder={(templates.data ?? []).length ? k('템플릿 없이 새로 작성') : k('등록된 템플릿이 없습니다.')} /></SelectTrigger><SelectContent>{(templates.data ?? []).map(t => <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}</SelectContent></Select></div>
      </div>}
      <div className="min-w-0 space-y-2"><Label htmlFor="survey-title">{isTemplate ? k('템플릿 제목') : k('설문 제목')}</Label><Input id="survey-title" maxLength={200} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></div>
      <div className="min-w-0 space-y-2"><Label htmlFor="survey-description">{k('안내 문구 · 선택')}</Label><Textarea id="survey-description" rows={2} maxLength={2000} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></div>
      {!isTemplate && <div className="flex min-w-0 flex-wrap items-center gap-2"><Switch id="survey-anonymous" checked={draft.anonymous} disabled={draft.locked} onCheckedChange={anonymous => setDraft({ ...draft, anonymous })} /><Label htmlFor="survey-anonymous">{k('익명으로 받기')}</Label><span className="text-sm text-muted-foreground">{draft.anonymous ? k('결과에 응답자 이름과 제출 시각이 나오지 않습니다.') : k('기본은 실명입니다. 결과에 응답자 이름이 나옵니다.')}</span></div>}
      <QuestionEditor questions={draft.questions} locked={draft.locked} onChange={questions => setDraft({ ...draft, questions })} />
      {problem && <p className="text-sm text-muted-foreground">{k(problem)}</p>}
      <div className="flex min-w-0 flex-wrap justify-end gap-2"><Button type="button" variant="outline" disabled={save.isPending} onClick={() => { setDraft(undefined); setNotice(''); }}>{k('취소')}</Button><Button type="submit" disabled={Boolean(problem) || save.isPending}>{save.isPending ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Save className="h-4 w-4" />}{k('저장')}</Button></div>
    </form> : <Button onClick={() => { setNotice(''); setDraft(blank()); }}><Plus className="h-4 w-4" />{isTemplate ? k('템플릿 등록') : k('설문 만들기')}</Button>}

    {!draft && (isTemplate ? <QueryState query={templates}>{!(templates.data ?? []).length ? <p className="py-8 text-muted-foreground">{k('등록된 템플릿이 없습니다.')}</p> : <ul aria-label={k('템플릿 목록')} className="min-w-0">{(templates.data ?? []).map(t => <li key={t.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b-2 border-border/80 py-4">
      <div className="min-w-0 flex-1"><h2 className="break-words font-medium">{t.title}</h2><p className="mt-1 text-sm text-muted-foreground">{k('문항 {{n}}개', { n: t.questions.length })} · {growthDate(t.updated_at)}</p></div>
      <div className="flex shrink-0 gap-2"><Button variant="outline" size="sm" onClick={() => editTemplate(t)}><Pencil className="h-4 w-4" />{k('수정')}</Button><Button variant="outline" size="sm" disabled={copy.isPending} onClick={() => copy.mutate(t.id)}><Copy className="h-4 w-4" />{k('복제')}</Button></div>
    </li>)}</ul>}</QueryState>
    : <QueryState query={surveys}>{!(surveys.data ?? []).length ? <p className="py-8 text-muted-foreground">{k('등록된 설문이 없습니다.')}</p> : <ul aria-label={k('설문 목록')} className="min-w-0">{(surveys.data ?? []).map(s => <li key={s.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b-2 border-border/80 py-4">
      <div className="min-w-0 flex-1"><h2 className="break-words font-medium">{s.title}</h2><p className="mt-1 break-words text-sm text-muted-foreground">{s.training_date} · {s.training_title} · {s.branch_name}</p>
        <p className="mt-1 text-sm text-muted-foreground">{k('응답 {{n}}명', { n: s.response_count })} / {k('참석 {{n}}명', { n: s.target_count })} · {s.status === 'open' ? k('진행 중') : k('마감')} · {s.anonymous ? k('익명') : k('실명')}</p></div>
      <div className="flex shrink-0 flex-wrap gap-2"><Button asChild variant="outline" size="sm"><Link to={`${root}/${s.id}`}><BarChart3 className="h-4 w-4" />{k('결과 보기')}</Link></Button><Button variant="outline" size="sm" onClick={() => editSurvey(s)}><Pencil className="h-4 w-4" />{k('수정')}</Button><Button variant="outline" size="sm" disabled={toggle.isPending} onClick={() => toggle.mutate(s)}>{s.status === 'open' ? k('마감하기') : k('다시 열기')}</Button></div>
    </li>)}</ul>}</QueryState>)}
  </section>;
}

/** 설문 결과: 요약 / 문항별 / 전체 응답. 익명 설문은 서버가 응답자 이름과 제출 시각을 보내지 않습니다. */
export function SurveyResultsPage() { useTranslation();
  const root = `${managementRoot(useLocation().pathname)}/surveys`;
  const { survey: id } = useParams(); const [params, setParams] = useSearchParams();
  const view = ['questions', 'responses'].includes(params.get('view') ?? '') ? params.get('view')! : 'summary';
  const query = useSurveyResults(id);
  const data = query.isError ? undefined : query.data;
  const stats = data ? summarize(data.survey.questions, data.responses) : [];
  const rate = data ? responseRate(data.responses.length, data.target_count) : null;
  const scales = stats.filter(s => typeof s.average === 'number');
  const overall = scales.length ? Math.round((scales.reduce((a, s) => a + (s.average ?? 0), 0) / scales.length) * 10) / 10 : null;
  return <section className="min-w-0 space-y-6">
    <Header title={k('설문 결과')} back={root} />
    <QueryState query={query}>{data && <>
      <div className="min-w-0"><h2 className="break-words text-xl font-semibold">{data.survey.title}</h2><p className="mt-1 break-words text-sm text-muted-foreground">{data.survey.training_date} · {data.survey.training_title} · {data.survey.branch_name} · {data.survey.status === 'open' ? k('진행 중') : k('마감')} · {data.survey.anonymous ? k('익명') : k('실명')}</p></div>
      <Tabs value={view} onValueChange={v => setParams(v === 'summary' ? {} : { view: v }, { replace: true })}><TabsList><TabsTrigger value="summary">{k('요약')}</TabsTrigger><TabsTrigger value="questions">{k('문항별')}</TabsTrigger><TabsTrigger value="responses">{k('전체 응답')}</TabsTrigger></TabsList></Tabs>
      {view === 'summary' && <dl className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">{([[k('응답'), k('{{n}}명', { n: data.responses.length })], [k('참석 인원'), k('{{n}}명', { n: data.target_count })], [k('응답률'), rate === null ? '—' : `${rate}%`], [k('척도형 평균'), overall === null ? '—' : `${overall} / 5`]] as [string, string][]).map(([label, value]) => <div key={label} className="min-w-0 rounded-lg border border-border bg-card p-3"><dd className="text-2xl font-semibold tabular-nums">{value}</dd><dt className="mt-1 text-xs text-muted-foreground sm:text-sm">{label}</dt></div>)}</dl>}
      {view === 'questions' && <ol className="min-w-0 space-y-6">{data.survey.questions.map((q, i) => { const s = stats[i]; return <li key={q.id} className="min-w-0 space-y-3 border-b-2 border-border/80 pb-6">
        <h3 className="break-words font-medium">{i + 1}. {q.text} <span className="text-sm font-normal text-muted-foreground">{k('응답 {{n}}명', { n: s.answered })}</span></h3>
        {q.type === 'text' ? (s.texts?.length ? <ul className="min-w-0 space-y-2">{s.texts.map((text, x) => <li key={x} className="whitespace-pre-wrap break-words rounded-md bg-muted/50 p-3 text-sm">{text}</li>)}</ul> : <p className="text-sm text-muted-foreground">{k('응답이 없습니다.')}</p>)
        : <>{q.type === 'scale' && <p className="text-sm">{k('평균')} <span className="font-semibold tabular-nums">{s.average ?? '—'}</span> / 5</p>}
          <ul className="min-w-0 space-y-2">{(q.type === 'scale' ? SCALE.map(n => k('{{n}}점', { n })) : q.options ?? []).map((label, x) => { const count = s.counts?.[x] ?? 0; const pct = s.answered ? Math.round((count / s.answered) * 100) : 0; return <li key={x} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm"><span className="min-w-0 break-words">{label}</span><span className="tabular-nums text-muted-foreground">{k('{{n}}명', { n: count })} · {pct}%</span><div className="col-span-2 h-2 overflow-hidden rounded-full bg-secondary" aria-hidden="true"><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div></li>; })}</ul></>}
      </li>; })}</ol>}
      {view === 'responses' && (data.responses.length === 0 ? <p className="py-8 text-muted-foreground">{k('응답이 없습니다.')}</p> : <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead className="whitespace-nowrap">{k('응답자')}</TableHead>{!data.survey.anonymous && <TableHead className="whitespace-nowrap">{k('제출 시각')}</TableHead>}{data.survey.questions.map((q, i) => <TableHead key={q.id} className="min-w-40">{i + 1}. {q.text}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{data.responses.map((r, x) => <TableRow key={x}><TableCell className="whitespace-nowrap font-medium">{r.respondent ?? k('익명 {{n}}', { n: x + 1 })}</TableCell>{!data.survey.anonymous && <TableCell className="whitespace-nowrap text-muted-foreground">{r.submitted_at ? growthDate(r.submitted_at) : ''}</TableCell>}{data.survey.questions.map(q => <TableCell key={q.id} className="whitespace-pre-wrap break-words align-top">{answerText(q, r.answers[q.id]) || '—'}</TableCell>)}</TableRow>)}</TableBody></Table></div>)}
    </>}</QueryState>
  </section>;
}
