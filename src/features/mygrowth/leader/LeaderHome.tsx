import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { k } from '../uiText';
import { Header, QueryState } from '../screens/Shared';
import CoachingEditor from '../components/CoachingEditor';
import WeeklyContents from './WeeklyContents';
import PeriodNav, { usePeriod } from './PeriodNav';
import ScheduleCalendar from './ScheduleCalendar';
import ReportCards from './ReportCards';
import { useLeaderBranches, useLeaderReports } from './data';

function MySchedule() {
  const { year, month, move } = usePeriod();
  const branches = useLeaderBranches(year, month);
  const mine = branches.data?.find((b) => b.own);
  return (
    <section className="min-w-0 space-y-4">
      <PeriodNav year={year} month={month} onMove={move} />
      <QueryState query={branches}>{mine ? <><p className="text-sm text-muted-foreground">{mine.branch_name} · {k('날짜를 눌러 일정을 작성합니다.')}</p><ScheduleCalendar branchId={mine.branch_id} year={year} month={month} editable /></> : <p className="py-8 text-muted-foreground">{k('담당 매장이 확인되지 않습니다.')}</p>}</QueryState>
    </section>
  );
}

function ReportForm({ year, month, initial }: { year: number; month: number; initial: string }) {
  const client = useQueryClient();
  const [body, setBody] = useState(initial);
  const [notice, setNotice] = useState('');
  const save = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc('mygrowth_ll_report_save', { _year: year, _month: month, _body: body, _language: 'ko' }); if (error) throw error; },
    onSuccess: async () => { setNotice(k('리포트를 저장했습니다.')); await client.invalidateQueries({ queryKey: ['mygrowth-ll-reports'] }); },
    onError: () => setNotice(k('저장하지 못했습니다. 내용을 확인해 주십시오.')),
  });
  return (
    <form className="min-w-0 space-y-3" onSubmit={(e) => { e.preventDefault(); if (body.trim()) save.mutate(); }}>
      <Label htmlFor="ll-report">{k('{{month}}월 먼슬리 리포트', { month })}</Label>
      <CoachingEditor id="ll-report" maxLength={5000} rows={8} value={body} onChange={setBody} />
      {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      <div className="flex justify-end"><Button type="submit" disabled={!body.trim() || save.isPending}>{k('리포트 저장')}</Button></div>
    </form>
  );
}

function MyReport() {
  const { year, month, move } = usePeriod();
  const reports = useLeaderReports(year, month);
  const mine = reports.data?.find((r) => r.own);
  return (
    <section className="min-w-0 space-y-4">
      <PeriodNav year={year} month={month} onMove={move} />
      <QueryState query={reports}>
        <ReportForm key={`${year}-${month}-${mine?.id ?? 'new'}`} year={year} month={month} initial={mine?.body ?? ''} />
        {mine && <ReportCards reports={[mine]} defaultOpen />}
      </QueryState>
    </section>
  );
}

/** 다른 매장 러닝리더 작성분 열람(읽기 전용). 참석자 이름은 내려오지 않습니다. */
function AllStores() {
  const { year, month, move } = usePeriod();
  const [params, setParams] = useSearchParams();
  const branches = useLeaderBranches(year, month);
  const reports = useLeaderReports(year, month);
  const others = (branches.data ?? []).filter((b) => !b.own);
  const selected = others.find((b) => b.branch_id === params.get('store'))?.branch_id;
  const set = (store: string) => setParams((prev) => { const p = new URLSearchParams(prev); if (store) p.set('store', store); else p.delete('store'); return p; }, { replace: true });
  return (
    <section className="min-w-0 space-y-4">
      <PeriodNav year={year} month={month} onMove={move} />
      <div className="min-w-0 space-y-2 sm:max-w-xs">
        <Label htmlFor="ll-store">{k('매장')}</Label>
        <select id="ll-store" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={selected ?? ''} onChange={(e) => set(e.target.value)}>
          <option value="">{k('전체 매장')}</option>
          {others.map((b) => <option key={b.branch_id} value={b.branch_id}>{b.branch_name}</option>)}
        </select>
      </div>
      {selected && <ScheduleCalendar branchId={selected} year={year} month={month} />}
      <QueryState query={reports}><ReportCards reports={(reports.data ?? []).filter((r) => !r.own && (!selected || r.branch_id === selected))} /></QueryState>
    </section>
  );
}

/** 러닝리더 「Learning Leader」 하위 4탭. */
export default function LeaderHome() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'contents';
  return (
    <section className="growth-ui min-w-0 space-y-4">
      <Header title="Learning Leader" back="/my-growth" />
      <Tabs value={tab} onValueChange={(value) => setParams((prev) => { const p = new URLSearchParams(prev); p.set('tab', value); p.delete('store'); return p; }, { replace: true })}>
        <TabsList className="grid h-auto w-full grid-cols-4">
          {[['contents', k('주차별 콘텐츠')], ['schedule', k('월별 스케줄')], ['report', k('먼슬리 리포트')], ['stores', k('전체 스토어')]].map(([value, label]) => <TabsTrigger key={value} value={value} className="min-w-0 whitespace-normal break-keep px-1 text-xs sm:text-sm">{label}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="contents"><WeeklyContents /></TabsContent>
        <TabsContent value="schedule"><MySchedule /></TabsContent>
        <TabsContent value="report"><MyReport /></TabsContent>
        <TabsContent value="stores"><AllStores /></TabsContent>
      </Tabs>
    </section>
  );
}
