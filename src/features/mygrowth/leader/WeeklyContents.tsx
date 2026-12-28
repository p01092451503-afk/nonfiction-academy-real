import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, BookOpen, Pencil, Plus, Search, X } from 'lucide-react';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { k } from '../uiText';
import { QueryState } from '../screens/Shared';
import PeriodNav, { usePeriod } from './PeriodNav';
import { contentSchema, type ContentItem, type WeeklyContent } from './period';

const selectClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
type Form = { id: string | null; week: string; title: string; type: 'new' | 'review'; items: ContentItem[] };
const blank = (): Form => ({ id: null, week: '1', title: '', type: 'new', items: [] });

export function useWeeklyContents(year: number, month: number | null) {
  const { user } = useUser();
  return useQuery({
    queryKey: ['mygrowth-ll-contents', user?.id, year, month], enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('mygrowth_ll_content_list', { _year: year, _month: month as number });
      if (error) throw error;
      return z.array(contentSchema).parse(data);
    },
  });
}

/** 등록된 이러닝 강의를 키워드로 찾아 연결합니다. */
function CoursePicker({ items, onAdd }: { items: ContentItem[]; onAdd: (item: ContentItem) => void }) {
  const [keyword, setKeyword] = useState('');
  const term = keyword.trim();
  const query = useQuery({
    queryKey: ['mygrowth-ll-course-search', term], enabled: term.length > 0, staleTime: 0, gcTime: 0, retry: false,
    queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_ll_course_search', { _keyword: term }); if (error) throw error; return data ?? []; },
  });
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor="ll-course-search">{k('이러닝 강의 검색·연결')}</Label>
      <div className="relative min-w-0">
        <Search aria-hidden="true" className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input id="ll-course-search" className="pl-9" placeholder={k('강의 제목 키워드')} value={keyword} onChange={(e) => setKeyword(e.target.value)} />
      </div>
      {term && query.data && (query.data.length === 0
        ? <p className="text-sm text-muted-foreground">{k('검색 결과가 없습니다.')}</p>
        : <ul className="max-h-48 min-w-0 overflow-y-auto rounded-md border border-border">
          {query.data.map((course) => {
            const added = items.some((item) => item.course_id === course.id);
            return <li key={course.id} className="flex min-w-0 items-center justify-between gap-2 border-b border-border px-3 py-2 last:border-b-0">
              <span className="min-w-0 break-words text-sm">{course.title}</span>
              <Button type="button" size="sm" variant="outline" disabled={added} aria-label={`${course.title} ${k('연결')}`} onClick={() => onAdd({ type: 'course', course_id: course.id, title: course.title })}>{added ? k('연결됨') : k('연결')}</Button>
            </li>;
          })}
        </ul>)}
      {query.isError && <p role="alert" className="text-sm text-muted-foreground">{k('강의를 검색하지 못했습니다.')}</p>}
    </div>
  );
}

export default function WeeklyContents({ editable = false }: { editable?: boolean }) {
  const { year, month, move } = usePeriod();
  const query = useWeeklyContents(year, month);
  const client = useQueryClient();
  const [form, setForm] = useState<Form | null>(null);
  const [other, setOther] = useState('');
  const [useOther, setUseOther] = useState(false);
  const [notice, setNotice] = useState('');
  const refresh = () => client.invalidateQueries({ queryKey: ['mygrowth-ll-contents'] });

  const save = useMutation({
    mutationFn: async (next: Form) => {
      const items = [...next.items, ...(useOther && other.trim() ? [{ type: 'text' as const, body: other.trim() }] : [])]
        .map((item) => (item.type === 'course' ? { type: 'course', course_id: item.course_id! } : { type: 'text', body: item.body! }));
      const { error } = await supabase.rpc('mygrowth_ll_content_save', { _id: next.id as string, _year: year, _month: month, _week: Number(next.week), _title: next.title, _content_type: next.type, _items: items });
      if (error) throw error;
    },
    onSuccess: async () => { await refresh(); setForm(null); setNotice(k('주차별 콘텐츠를 저장했습니다.')); },
    onError: () => setNotice(k('저장하지 못했습니다. 제목과 연결할 내용을 확인해 주십시오.')),
  });
  const archive = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.rpc('mygrowth_ll_content_archive', { _id: id }); if (error) throw error; },
    onSuccess: async () => { await refresh(); setNotice(k('목록에서 감췄습니다.')); },
    onError: () => setNotice(k('처리하지 못했습니다.')),
  });

  const open = (content?: WeeklyContent) => {
    const text = content?.items.find((item) => item.type === 'text');
    setForm(content ? { id: content.id, week: String(content.week), title: content.title, type: content.content_type, items: content.items.filter((item) => item !== text) } : blank());
    setOther(text?.body ?? ''); setUseOther(Boolean(text)); setNotice('');
  };
  const ready = form && form.title.trim() && (form.items.length > 0 || (useOther && other.trim()));

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PeriodNav year={year} month={month} onMove={move} />
        {editable && !form && <Button onClick={() => open()}><Plus className="h-4 w-4" />{k('콘텐츠 작성')}</Button>}
      </div>
      {notice && <p role="status" className="rounded-md bg-secondary/60 p-3 text-sm">{notice}</p>}
      {editable && form && (
        <form className="min-w-0 space-y-4 rounded-xl border border-border bg-card p-4" onSubmit={(e) => { e.preventDefault(); if (ready) save.mutate(form); }}>
          <div className="grid min-w-0 gap-4 sm:grid-cols-3">
            <div className="min-w-0 space-y-2"><Label htmlFor="ll-week">{k('주차')}</Label><select id="ll-week" className={selectClass} value={form.week} onChange={(e) => setForm({ ...form, week: e.target.value })}>{[1, 2, 3, 4, 5, 6].map((w) => <option key={w} value={w}>{k('{{month}}월 {{week}}주차', { month, week: w })}</option>)}</select></div>
            <div className="min-w-0 space-y-2"><Label htmlFor="ll-type">{k('구분')}</Label><select id="ll-type" className={selectClass} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Form['type'] })}><option value="new">{k('신규')}</option><option value="review">{k('복습')}</option></select></div>
            <div className="min-w-0 space-y-2"><Label htmlFor="ll-title">{k('제목')}</Label><Input id="ll-title" maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          </div>
          {form.items.length > 0 && <ul aria-label={k('연결한 내용')} className="flex min-w-0 flex-wrap gap-2">
            {form.items.map((item, index) => <li key={item.course_id ?? `${item.body}-${index}`} className="flex max-w-full items-center gap-1 rounded-full border border-border bg-background pl-3 text-sm">
              <span className="min-w-0 truncate">{item.title ?? item.body ?? k('비공개 강의')}</span>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`${item.title ?? item.body} ${k('빼기')}`} onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== index) })}><X className="h-3.5 w-3.5" /></Button>
            </li>)}
          </ul>}
          <CoursePicker items={form.items} onAdd={(item) => setForm({ ...form, items: [...form.items, item] })} />
          <div className="min-w-0 space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={useOther} onChange={(e) => setUseOther(e.target.checked)} />{k('기타(직접 입력)')}</label>
            {useOther && <Input aria-label={k('기타 내용')} maxLength={500} value={other} onChange={(e) => setOther(e.target.value)} />}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setForm(null)}>{k('취소')}</Button>
            <Button type="submit" disabled={!ready || save.isPending}>{k('저장')}</Button>
          </div>
        </form>
      )}
      <QueryState query={query}>
        {query.data?.length ? <ul className="min-w-0">{query.data.map((content) => (
          <li key={content.id} className="min-w-0 space-y-2 border-b-2 border-border/80 py-4">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{k('{{month}}월 {{week}}주차', { month: content.month, week: content.week })} · {content.content_type === 'new' ? k('신규') : k('복습')}</p>
                <h3 className="break-words font-semibold">{content.title}</h3>
              </div>
              {editable && <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="outline" aria-label={`${content.title} ${k('수정')}`} onClick={() => open(content)}><Pencil className="h-4 w-4" />{k('수정')}</Button>
                <Button size="sm" variant="ghost" aria-label={`${content.title} ${k('보관')}`} onClick={() => { if (window.confirm(k('이 콘텐츠를 목록에서 감출까요?'))) archive.mutate(content.id); }}><Archive className="h-4 w-4" />{k('보관')}</Button>
              </div>}
            </div>
            <ul className="min-w-0 space-y-1">{content.items.map((item, index) => (
              <li key={index} className="flex min-w-0 items-start gap-2 text-sm">
                <BookOpen aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                {item.type === 'course' && item.title
                  ? <Link className="min-w-0 break-words underline underline-offset-2" to={`${editable ? '/admin' : '/student'}/courses/${item.course_id}`}>{item.title}</Link>
                  : <span className="min-w-0 break-words">{item.body ?? k('비공개 강의')}</span>}
              </li>
            ))}</ul>
          </li>
        ))}</ul> : <p className="py-8 text-muted-foreground">{k('이 달에 등록된 콘텐츠가 없습니다.')}</p>}
      </QueryState>
    </section>
  );
}
