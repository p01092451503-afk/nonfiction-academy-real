import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { k } from '../uiText';
import { QueryState } from '../screens/Shared';
import { TrainerContents } from './WeeklyContents';
import PeriodNav, { usePeriod } from './PeriodNav';
import ScheduleCalendar from './ScheduleCalendar';
import ReportCards from './ReportCards';
import { useLeaderBranches, useLeaderReports } from './data';

/** 매장별 전파교육 스케줄(러닝리더 작성분, 조회 전용). */
function StoreSchedules() {
  const { year, month, move } = usePeriod();
  const [params, setParams] = useSearchParams();
  const branches = useLeaderBranches(year, month);
  const selected = branches.data?.find((b) => b.branch_id === params.get('store'));
  const set = (store: string | null) => setParams((prev) => { const p = new URLSearchParams(prev); if (store) p.set('store', store); else p.delete('store'); return p; }, { replace: true });
  return (
    <section className="min-w-0 space-y-4">
      <PeriodNav year={year} month={month} onMove={move} />
      <QueryState query={branches}>
        {selected ? (
          <div className="min-w-0 space-y-3">
            <Button variant="outline" size="sm" onClick={() => set(null)}><ArrowLeft className="h-4 w-4" />{k('매장 목록')}</Button>
            <h3 className="font-semibold">{selected.branch_name}</h3>
            <ScheduleCalendar branchId={selected.branch_id} year={year} month={month} />
          </div>
        ) : (
          <ul className="min-w-0">{(branches.data ?? []).map((branch) => (
            <li key={branch.branch_id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b-2 border-border/80 py-3">
              <div className="min-w-0"><p className="break-words font-semibold">{branch.branch_name}</p><p className="text-xs text-muted-foreground">{k('러닝리더')} {branch.leader_names.join(', ') || k('미지정')} · {k('일정')} {branch.schedule_count}{k('건')}</p></div>
              <Button size="sm" variant="outline" aria-label={`${branch.branch_name} ${k('스케줄 보기')}`} onClick={() => set(branch.branch_id)}><CalendarDays className="h-4 w-4" />{k('스케줄 보기')}</Button>
            </li>
          ))}</ul>
        )}
      </QueryState>
    </section>
  );
}

function MonthlyReports() {
  const { year, month, move } = usePeriod();
  const reports = useLeaderReports(year, month);
  return (
    <section className="min-w-0 space-y-4">
      <PeriodNav year={year} month={month} onMove={move} />
      <QueryState query={reports}><ReportCards reports={reports.data ?? []} canFeedback /></QueryState>
    </section>
  );
}

/** 트레이너 「코칭 > Learning Leader 관리」 3탭. */
export default function TrainerLeaderAdmin() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'contents';
  return (
    <section className="min-w-0 space-y-6">
      <header className="border-b-2 border-border/80 pb-4">
        <h1 className="flex min-w-0 items-center gap-2 text-xl font-semibold sm:text-2xl"><UsersRound className="h-6 w-6 shrink-0" />{k('Learning Leader 관리')}</h1>
        <p className="mt-1 text-muted-foreground">{k('주차별 컨텐츠 · 매장별 전파교육 스케줄 · 먼슬리 리포트')}</p>
      </header>
      <Tabs value={tab} onValueChange={(value) => setParams((prev) => { const p = new URLSearchParams(prev); p.set('tab', value); p.delete('store'); p.delete('content'); p.delete('mode'); return p; }, { replace: true })}>
        <TabsList className="flex h-auto w-full flex-wrap justify-start sm:w-auto">
          <TabsTrigger value="contents">{k('주차별 컨텐츠')}</TabsTrigger>
          <TabsTrigger value="schedules">{k('매장별 전파교육 스케줄')}</TabsTrigger>
          <TabsTrigger value="reports">{k('먼슬리 리포트')}</TabsTrigger>
        </TabsList>
        <TabsContent value="contents"><TrainerContents /></TabsContent>
        <TabsContent value="schedules"><StoreSchedules /></TabsContent>
        <TabsContent value="reports"><MonthlyReports /></TabsContent>
      </Tabs>
    </section>
  );
}
