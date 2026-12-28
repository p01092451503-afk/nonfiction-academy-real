import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArrowLeft, Pencil, Plus } from 'lucide-react';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { k } from '../uiText';
import { koreanToday } from '../resultEntry';
import { QueryState } from '../screens/Shared';
import PeriodNav, { usePeriod } from './PeriodNav';
import { shiftMonth } from './period';
import { COUNTRIES, guideSchema } from './guide';
import GuideForm from './GuideForm';
import GuideView, { GuideFileButton, countryLabel, weekSpans } from './GuideView';

const selectClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

/** 볼 수 있는 국가 범위는 서버가 정합니다. 비운 조건은 전체입니다. */
export function useGuides(year: number | null, month: number | null, country: string | null = null) {
  const { user } = useUser();
  return useQuery({
    queryKey: ['mygrowth-ll-guides', user?.id, year, month, country], enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('mygrowth_ll_guide_list', { _year: year as number, _month: month as number, _country: country as string });
      if (error) throw error;
      return z.array(guideSchema).parse(data);
    },
  });
}

/** 러닝리더 「주차별 콘텐츠」: 등록 구조 그대로 읽기 전용. */
export default function WeeklyContents() {
  const { year, month, move } = usePeriod();
  const query = useGuides(year, month);
  return (
    <section className="min-w-0 space-y-4">
      <PeriodNav year={year} month={month} onMove={move} />
      <QueryState query={query}>
        {query.data?.length
          ? <ul className="min-w-0 space-y-6">{query.data.map((guide) => <li key={guide.id} className="min-w-0 rounded-xl border border-border bg-card p-4"><GuideView guide={guide} courseBase="/student" /></li>)}</ul>
          : <p className="py-8 text-muted-foreground">{k('이 달에 등록된 콘텐츠가 없습니다.')}</p>}
      </QueryState>
    </section>
  );
}

/** 상세 보기·수정 한 건. */
function GuidePage({ id, editing, onClose, onEdit }: { id: string; editing: boolean; onClose: (notice?: string) => void; onEdit: () => void }) {
  const query = useGuides(null, null);
  const client = useQueryClient();
  const guide = query.data?.find((item) => item.id === id);
  const archive = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc('mygrowth_ll_content_archive', { _id: id }); if (error) throw error; },
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['mygrowth-ll-guides'] }); onClose(k('목록에서 감췄습니다.')); },
  });
  if (guide && editing) return <GuideForm key={guide.id} guide={guide} onClose={onClose} />;
  return (
    <div className="min-w-0 space-y-4">
      <Button variant="outline" size="sm" onClick={() => onClose()}><ArrowLeft className="h-4 w-4" />{k('컨텐츠 목록')}</Button>
      <QueryState query={query}>
        {guide ? (
          <>
            <GuideView guide={guide} courseBase="/admin" />
            {archive.isError && <p role="alert" className="text-sm text-destructive">{k('처리하지 못했습니다.')}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" disabled={archive.isPending} onClick={() => { if (window.confirm(k('이 콘텐츠를 목록에서 감출까요?'))) archive.mutate(); }}><Archive className="h-4 w-4" />{k('목록에서 감추기')}</Button>
              <Button onClick={onEdit}><Pencil className="h-4 w-4" />{k('수정')}</Button>
            </div>
          </>
        ) : <p className="py-8 text-muted-foreground">{k('콘텐츠를 찾을 수 없습니다.')}</p>}
      </QueryState>
    </div>
  );
}

/** 트레이너 「주차별 컨텐츠」 탭: 목록(조회 월·대상 국가), 등록, 상세 보기, 수정. */
export function TrainerContents() {
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState('');
  const picked = /^(\d{4})-(\d{1,2})$/.exec(params.get('period') ?? '');
  const year = picked ? Number(picked[1]) : null, month = picked ? Number(picked[2]) : null;
  const country = COUNTRIES[params.get('country') ?? ''] ? params.get('country') : null;
  const open = params.get('content');
  const query = useGuides(year, month, country);
  const update = (values: Record<string, string | null>) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    for (const [key, value] of Object.entries(values)) { if (value) next.set(key, value); else next.delete(key); }
    return next;
  }, { replace: true });
  const show = (content: string, mode: 'view' | 'edit') => { setNotice(''); update({ content, mode }); };
  const close = (message?: string) => { setNotice(message ?? ''); update({ content: null, mode: null }); };

  if (open === 'new') return <GuideForm onClose={close} />;
  if (open) return <GuidePage id={open} editing={params.get('mode') === 'edit'} onClose={close} onEdit={() => show(open, 'edit')} />;

  const today = koreanToday();
  const months = Array.from({ length: 37 }, (_, i) => shiftMonth(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 12 - i));
  return (
    <section className="min-w-0 space-y-4">
      <div className="flex justify-end"><Button onClick={() => show('new', 'edit')}><Plus className="h-4 w-4" />{k('컨텐츠 등록')}</Button></div>
      {notice && <p role="status" className="rounded-md bg-secondary/60 p-3 text-sm">{notice}</p>}
      <div className="flex min-w-0 flex-wrap items-end gap-3">
        <div className="w-full min-w-0 space-y-2 sm:w-44"><Label htmlFor="ll-period">{k('조회 월')}</Label>
          <select id="ll-period" className={selectClass} value={picked ? `${year}-${month}` : ''} onChange={(e) => update({ period: e.target.value })}>
            <option value="">{k('전체 월')}</option>
            {months.map((m) => <option key={`${m.year}-${m.month}`} value={`${m.year}-${m.month}`}>{k('{{year}}년 {{month}}월', m)}</option>)}
          </select></div>
        <div className="w-full min-w-0 space-y-2 sm:w-44"><Label htmlFor="ll-target">{k('대상 국가')}</Label>
          <select id="ll-target" className={selectClass} value={country ?? ''} onChange={(e) => update({ country: e.target.value })}>
            <option value="">{k('전체 국가')}</option>
            {Object.entries(COUNTRIES).map(([code, name]) => <option key={code} value={code}>{k(name)}</option>)}
          </select></div>
        <p aria-live="polite" className="pb-2 text-sm text-muted-foreground sm:ml-auto">{k('총 {{n}}건', { n: query.data?.length ?? 0 })}</p>
      </div>
      <QueryState query={query}>
        {query.data?.length ? (
          <Table className="min-w-[56rem] [&_td]:px-2 [&_th]:px-2">
            <TableHeader><TableRow>
              <TableHead className="whitespace-nowrap">{k('월')}</TableHead>
              <TableHead className="min-w-44">{k('컨텐츠명 · Main Topic')}</TableHead>
              <TableHead className="whitespace-nowrap">{k('대상 국가')}</TableHead>
              <TableHead className="whitespace-nowrap">{k('주차')}</TableHead>
              <TableHead className="min-w-40">{k('관련 자료')}</TableHead>
              <TableHead className="whitespace-nowrap">{k('등록일')}</TableHead>
              <TableHead className="whitespace-nowrap">{k('관리')}</TableHead>
            </TableRow></TableHeader>
            <TableBody>{query.data.map((guide) => (
              <TableRow key={guide.id}>
                <TableCell className="whitespace-nowrap">{k('{{year}}년 {{month}}월', { year: guide.year, month: guide.month })}</TableCell>
                <TableCell><p className="break-words font-medium">{guide.product}</p><p className="break-words text-xs text-muted-foreground">{guide.main_topic}</p></TableCell>
                <TableCell className="whitespace-nowrap">{countryLabel(guide.target_country)}</TableCell>
                <TableCell>{weekSpans(guide.guide_rows).map((span, index, all) => <span key={index} className="inline-block whitespace-nowrap">{span}{index < all.length - 1 && '·'}</span>)}</TableCell>
                <TableCell className="max-w-56">{guide.files.length ? <ul className="min-w-0">{guide.files.map((file) => <li key={file.id} className="min-w-0"><GuideFileButton file={file} /></li>)}</ul> : '-'}</TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">{koreanToday(new Date(guide.created_at))}</TableCell>
                <TableCell><div className="flex gap-1">
                  <Button size="sm" variant="outline" aria-label={`${guide.product} ${k('상세 보기')}`} onClick={() => show(guide.id, 'view')}>{k('상세 보기')}</Button>
                  <Button size="sm" variant="outline" aria-label={`${guide.product} ${k('수정')}`} onClick={() => show(guide.id, 'edit')}>{k('수정')}</Button>
                </div></TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        ) : <p className="py-8 text-muted-foreground">{k('조건에 맞는 컨텐츠가 없습니다.')}</p>}
      </QueryState>
    </section>
  );
}
