import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Paperclip, Plus, Search, Trash2, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { k } from '../uiText';
import { koreanToday } from '../resultEntry';
import { shiftMonth } from './period';
import {
  COUNTRIES, FILE_ACCEPT, MAX_COURSES, MAX_FILES, MAX_ROWS, TASKS, TASK_LABELS, WEEKS,
  acceptsFile, applyCommon, blankRow, draftFrom, draftProblem, savePayload,
  type Guide, type GuideRow,
} from './guide';

const selectClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
const columns = 'xl:grid-cols-[6.5rem_minmax(0,1fr)_10rem_16rem_2.5rem]';
const head = 'text-xs font-medium text-muted-foreground';
// 테마의 모서리 값이 커서 체크박스가 원처럼 보이지 않게 고정합니다.
const box = 'rounded-[4px]';
const problems = () => ({
  product: k('Product 를 입력해 주십시오.'), topic: k('Main Topic 을 입력해 주십시오.'),
  weeks: k('모든 행에서 주차를 1개 이상 골라 주십시오.'), other: k('「기타」 과제를 고른 행은 기타 과제를 적어 주십시오.'),
});

/** 「강의 검색」: 키워드로 등록된 이러닝 강의를 찾아 + 로 연결합니다. */
function CourseSearch({ row, label, disabled, onChange }: { row: GuideRow; label: string; disabled: boolean; onChange: (courses: GuideRow['courses']) => void }) {
  const [keyword, setKeyword] = useState('');
  const term = keyword.trim();
  const query = useQuery({
    queryKey: ['mygrowth-ll-course-search', term], enabled: term.length > 0 && !disabled, staleTime: 0, gcTime: 0, retry: false,
    queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_ll_course_search', { _keyword: term }); if (error) throw error; return data ?? []; },
  });
  return (
    <div className="min-w-0 space-y-2">
      {!disabled && (
        <div className="relative min-w-0">
          <Search aria-hidden="true" className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input aria-label={`${label} ${k('강의 검색')}`} className="pl-9" placeholder={k('강의 검색')} value={keyword}
            onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} onChange={(e) => setKeyword(e.target.value)} />
        </div>
      )}
      {!disabled && term && query.data && (query.data.length === 0
        ? <p className="text-xs text-muted-foreground">{k('검색 결과가 없습니다.')}</p>
        : <ul className="max-h-44 min-w-0 overflow-y-auto rounded-md border border-border bg-background">
          {query.data.map((course) => {
            const added = row.courses.some((item) => item.id === course.id);
            return (
              <li key={course.id} className="flex min-w-0 items-center justify-between gap-2 border-b border-border px-2 py-1 last:border-b-0">
                <span className="min-w-0 break-words text-sm">{course.title}</span>
                <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0" disabled={added || row.courses.length >= MAX_COURSES} aria-label={`${course.title} ${k('연결')}`}
                  onClick={() => onChange([...row.courses, { id: course.id, title: course.title }])}><Plus className="h-4 w-4" /></Button>
              </li>
            );
          })}
        </ul>)}
      {!disabled && query.isError && <p role="alert" className="text-xs text-destructive">{k('강의를 검색하지 못했습니다.')}</p>}
      {row.courses.length > 0 && (
        <ul aria-label={`${label} ${k('연결한 강의')}`} className="min-w-0">
          {row.courses.map((course) => (
            <li key={course.id} className="flex min-w-0 items-center justify-between gap-2 text-sm">
              <span className="min-w-0 break-words">{course.title ?? k('비공개 강의')}</span>
              {!disabled && <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label={`${course.title ?? k('비공개 강의')} ${k('빼기')}`}
                onClick={() => onChange(row.courses.filter((item) => item.id !== course.id))}><X className="h-4 w-4" /></Button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GuideRowFields({ row, index, locked, canRemove, onChange, onRemove }: { row: GuideRow; index: number; locked: boolean; canRemove: boolean; onChange: (row: GuideRow) => void; onRemove: () => void }) {
  const label = k('{{n}}번째 행', { n: index + 1 });
  const toggle = <T,>(list: T[], value: T, on: boolean) => (on ? [...list, value] : list.filter((item) => item !== value));
  return (
    <li role="group" aria-label={label} className={`grid min-w-0 gap-4 border-b-2 border-border/80 py-4 ${columns}`}>
      <fieldset className="min-w-0">
        <legend className={`${head} mb-2 xl:sr-only`}>Week</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2 xl:flex-col">
          {WEEKS.map((week) => (
            <label key={week} className="flex items-center gap-2 text-sm">
              <Checkbox className={box} checked={row.weeks.includes(week)} onCheckedChange={(on) => onChange({ ...row, weeks: toggle(row.weeks, week, on === true).sort() })} />
              {k('{{week}}주차', { week })}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="min-w-0">
        <p className={`${head} mb-2 xl:hidden`}>Comments</p>
        <Textarea aria-label={`${label} Comments`} rows={6} maxLength={2000} className="h-full min-h-32" placeholder={k('교육 내용, 실습, 롤플레잉 상황')} value={row.comments} onChange={(e) => onChange({ ...row, comments: e.target.value })} />
      </div>
      <fieldset className="min-w-0 space-y-2" disabled={locked}>
        <legend className={`${head} mb-2 xl:sr-only`}>{k('과제')}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2 xl:flex-col">
          {TASKS.map((task) => (
            <label key={task} className="flex items-center gap-2 text-sm">
              <Checkbox className={box} disabled={locked} checked={row.tasks.includes(task)} onCheckedChange={(on) => onChange({ ...row, tasks: toggle(row.tasks, task, on === true), other_task: task === 'other' && on !== true ? '' : row.other_task })} />
              {k(TASK_LABELS[task])}
            </label>
          ))}
        </div>
        {row.tasks.includes('other') && <Input aria-label={`${label} ${k('기타 과제')}`} placeholder={k('기타 과제')} maxLength={200} value={row.other_task} onChange={(e) => onChange({ ...row, other_task: e.target.value })} />}
      </fieldset>
      <fieldset className="min-w-0 space-y-2" disabled={locked}>
        <legend className={`${head} mb-2 xl:sr-only`}>E-learning</legend>
        <div className="flex gap-4">
          {(['new', 'review'] as const).map((type) => (
            <label key={type} className="flex items-center gap-2 text-sm">
              <input type="radio" name={`ll-type-${index}`} className="h-4 w-4 accent-primary" checked={row.learning_type === type} onChange={() => onChange({ ...row, learning_type: type })} />
              {type === 'new' ? k('신규') : k('복습')}
            </label>
          ))}
        </div>
        <CourseSearch row={row} label={label} disabled={locked} onChange={(courses) => onChange({ ...row, courses })} />
      </fieldset>
      <div className="flex justify-end xl:block">
        <Button type="button" variant="ghost" size="icon" disabled={!canRemove} aria-label={`${label} ${k('삭제')}`} onClick={onRemove}><Trash2 className="h-4 w-4" /></Button>
      </div>
    </li>
  );
}

/** 「컨텐츠 등록」·수정. 저장 뒤 관련 자료를 올리고, 「취소」하면 아무것도 바뀌지 않습니다. */
export default function GuideForm({ guide, onClose }: { guide?: Guide; onClose: (notice?: string) => void }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState(() => draftFrom(guide, koreanToday()));
  const [keptFiles, setKeptFiles] = useState(guide?.files ?? []);
  const [removed, setRemoved] = useState<string[]>([]);
  const [added, setAdded] = useState<{ key: number; file: File }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const nextKey = useRef(0);
  const [rowKeys, setRowKeys] = useState(() => draft.rows.map((_, i) => i));
  const nextRowKey = useRef(draft.rows.length);

  const today = koreanToday();
  const thisMonth = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  const months = Array.from({ length: 25 }, (_, i) => shiftMonth(thisMonth.year, thisMonth.month, i - 12));
  const period = `${draft.year}-${draft.month}`;
  if (!months.some((m) => `${m.year}-${m.month}` === period)) months.unshift({ year: draft.year, month: draft.month });

  const setRows = (rows: GuideRow[], common = draft.common) => setDraft({ ...draft, common, rows: applyCommon(rows, common) });
  const fileCount = keptFiles.length + added.length;

  function pick(list: FileList | null) {
    const files = [...(list ?? [])];
    const valid = files.filter((file) => acceptsFile(file.name, file.size)).slice(0, MAX_FILES - fileCount);
    setError(valid.length === files.length ? '' : k('문서·PDF·이미지 파일만, 파일당 50MB 이하, 10개까지 첨부할 수 있습니다.'));
    setAdded([...added, ...valid.map((file) => ({ key: nextKey.current++, file }))]);
    if (fileInput.current) fileInput.current.value = '';
  }

  async function save() {
    const problem = draftProblem(draft);
    if (problem) { setError(problems()[problem]); return; }
    setBusy(true); setError('');
    const { data: id, error: failed } = await supabase.rpc('mygrowth_ll_guide_save', savePayload(draft));
    if (failed || !id) { setBusy(false); setError(k('저장하지 못했습니다. 입력 내용을 확인해 주십시오.')); return; }
    // 다시 저장해도 같은 콘텐츠를 고치도록 번호를 기억합니다.
    setDraft((current) => ({ ...current, id }));
    const stillRemoved: string[] = [];
    for (const file of removed) {
      const { error: e } = await supabase.rpc('mygrowth_ll_file_archive', { _file: file });
      if (e) stillRemoved.push(file);
    }
    setRemoved(stillRemoved);
    const stillAdded: typeof added = [];
    for (const item of added) {
      const body = new FormData(); body.append('file', item.file); body.append('content', id);
      const { error: e } = await supabase.functions.invoke('mygrowth-ll-files', { body });
      if (e) stillAdded.push(item);
    }
    setAdded(stillAdded);
    await client.invalidateQueries({ queryKey: ['mygrowth-ll-guides'] });
    setBusy(false);
    if (stillAdded.length || stillRemoved.length) setError(k('컨텐츠는 저장했지만 일부 관련 자료를 처리하지 못했습니다. 파일을 확인하고 다시 저장해 주십시오.'));
    else onClose(k('컨텐츠를 저장했습니다.'));
  }

  return (
    <form noValidate className="min-w-0 space-y-8" onSubmit={(e) => { e.preventDefault(); if (!busy) void save(); }}>
      <h2 className="text-lg font-semibold">{guide ? k('컨텐츠 수정') : k('컨텐츠 등록')}</h2>

      <section aria-label={k('기본 정보')} className="min-w-0 space-y-4">
        <h3 className="font-semibold">{k('1. 기본 정보')}</h3>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <div className="min-w-0 space-y-2"><Label htmlFor="ll-month">{k('월')}</Label>
            <select id="ll-month" className={selectClass} value={period} onChange={(e) => { const [year, month] = e.target.value.split('-').map(Number); setDraft({ ...draft, year, month }); }}>
              {months.map((m) => <option key={`${m.year}-${m.month}`} value={`${m.year}-${m.month}`}>{k('{{year}}년 {{month}}월', m)}</option>)}
            </select></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="ll-country">{k('대상 국가')}</Label>
            <select id="ll-country" className={selectClass} value={draft.country} onChange={(e) => setDraft({ ...draft, country: e.target.value })}>
              <option value="">{k('전체 국가')}</option>
              {Object.entries(COUNTRIES).map(([code, name]) => <option key={code} value={code}>{k(name)}</option>)}
            </select></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="ll-product">Product</Label><Input id="ll-product" maxLength={200} placeholder="NEW Scent intro & description 향수 / 홈프레그런스" value={draft.product} onChange={(e) => setDraft({ ...draft, product: e.target.value })} /></div>
          <div className="min-w-0 space-y-2"><Label htmlFor="ll-meeting">Monthly meeting</Label><Input id="ll-meeting" maxLength={200} placeholder={k('예: 3월 12일 10:00 또는 일정 추후 공지')} value={draft.meeting} onChange={(e) => setDraft({ ...draft, meeting: e.target.value })} /></div>
          <div className="min-w-0 space-y-2 sm:col-span-2"><Label htmlFor="ll-topic">Main Topic</Label><Input id="ll-topic" maxLength={500} placeholder={k('이번 달 핵심 교육 주제')} value={draft.mainTopic} onChange={(e) => setDraft({ ...draft, mainTopic: e.target.value })} /></div>
        </div>
      </section>

      <section aria-label={k('주차별 전파 교육 가이드')} className="min-w-0 space-y-2">
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-semibold">{k('2. 주차별 전파 교육 가이드')}</h3>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox className={box} checked={draft.common} onCheckedChange={(on) => setRows(draft.rows, on === true)} />
            {k('과제 및 E-learning 공통 적용')}
          </label>
        </div>
        <div className="min-w-0">
          <div aria-hidden="true" className={`hidden gap-4 border-b border-border pb-2 xl:grid ${columns}`}>
            <span className={head}>Week</span><span className={head}>Comments</span><span className={head}>{k('과제')}</span><span className={head}>E-learning</span><span />
          </div>
          <ul className="min-w-0">
            {draft.rows.map((row, index) => (
              <GuideRowFields key={rowKeys[index]} row={row} index={index} locked={draft.common && index > 0} canRemove={draft.rows.length > 1}
                onChange={(next) => setRows(draft.rows.map((r, i) => (i === index ? next : r)))}
                onRemove={() => { setRowKeys(rowKeys.filter((_, i) => i !== index)); setRows(draft.rows.filter((_, i) => i !== index)); }} />
            ))}
          </ul>
        </div>
        <Button type="button" variant="outline" disabled={draft.rows.length >= MAX_ROWS} onClick={() => { setRowKeys([...rowKeys, nextRowKey.current++]); setRows([...draft.rows, blankRow()]); }}><Plus className="h-4 w-4" />{k('주차 추가')}</Button>
      </section>

      <section aria-label={k('관련 자료 첨부')} className="min-w-0 space-y-3">
        <h3 className="font-semibold">{k('3. 관련 자료 첨부(선택)')}</h3>
        <p className="text-sm text-muted-foreground">{k('워드·PDF·엑셀·PPT·이미지 · 파일당 50MB 이하 · 10개까지')}</p>
        <input ref={fileInput} type="file" multiple accept={FILE_ACCEPT} className="sr-only" tabIndex={-1} aria-label={k('관련 자료 파일')} onChange={(e) => pick(e.target.files)} />
        <Button type="button" variant="outline" disabled={busy || fileCount >= MAX_FILES} onClick={() => fileInput.current?.click()}><Paperclip className="h-4 w-4" />{k('파일 선택')}</Button>
        {fileCount > 0 && (
          <ul aria-label={k('첨부할 관련 자료')} className="min-w-0">
            {keptFiles.map((file) => (
              <li key={file.id} className="flex min-w-0 items-center justify-between gap-2 border-b border-border py-1 text-sm">
                <span className="min-w-0 break-all">{file.filename}</span>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" disabled={busy} aria-label={`${file.filename} ${k('빼기')}`} onClick={() => { setKeptFiles(keptFiles.filter((f) => f.id !== file.id)); setRemoved([...removed, file.id]); }}><X className="h-4 w-4" /></Button>
              </li>
            ))}
            {added.map(({ key, file }) => (
              <li key={key} className="flex min-w-0 items-center justify-between gap-2 border-b border-border py-1 text-sm">
                <span className="min-w-0 break-all">{file.name} <span className="text-muted-foreground">· {k('저장하면 올라갑니다')}</span></span>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" disabled={busy} aria-label={`${file.name} ${k('빼기')}`} onClick={() => setAdded(added.filter((f) => f.key !== key))}><X className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" disabled={busy} onClick={() => onClose()}>{k('취소')}</Button>
        <Button type="submit" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{k('저장')}</Button>
      </div>
    </form>
  );
}
