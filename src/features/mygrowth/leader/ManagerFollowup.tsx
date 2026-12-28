import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { k } from '../uiText';
import { Header, QueryState } from '../screens/Shared';
import PeriodNav, { usePeriod } from './PeriodNav';
import ScheduleCalendar from './ScheduleCalendar';
import ReportCards from './ReportCards';
import { useLeaderBranches, useLeaderReports } from './data';

/** 스토어매니저 「Learning Leader 팔로업」: 본인 매장의 일정과 먼슬리 리포트를 조회만 합니다. */
export default function ManagerFollowup() {
  const { year, month, move } = usePeriod();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'schedule';
  const branches = useLeaderBranches(year, month);
  const reports = useLeaderReports(year, month);
  // detail = 서버가 확인한 상세 조회 범위(본인 매장)
  const mine = (branches.data ?? []).filter((b) => b.detail);
  return (
    <section className="growth-ui min-w-0 space-y-4">
      <Header title={k('Learning Leader 팔로업')} back="/my-growth" />
      <PeriodNav year={year} month={month} onMove={move} />
      <Tabs value={tab} onValueChange={(value) => setParams((prev) => { const p = new URLSearchParams(prev); p.set('tab', value); return p; }, { replace: true })}>
        <TabsList className="grid w-full grid-cols-2 sm:w-[360px]">
          <TabsTrigger value="schedule">{k('월별 스케줄')}</TabsTrigger>
          <TabsTrigger value="report">{k('먼슬리 리포트')}</TabsTrigger>
        </TabsList>
        <TabsContent value="schedule">
          <QueryState query={branches}>
            {mine.length ? mine.map((branch) => (
              <section key={branch.branch_id} className="min-w-0 space-y-3">
                <p className="text-sm text-muted-foreground">{branch.branch_name} · {k('러닝리더')} {branch.leader_names.join(', ') || k('미지정')}</p>
                <ScheduleCalendar branchId={branch.branch_id} year={year} month={month} />
              </section>
            )) : <p className="py-8 text-muted-foreground">{k('담당 매장이 확인되지 않습니다.')}</p>}
          </QueryState>
        </TabsContent>
        <TabsContent value="report">
          <QueryState query={reports}><ReportCards reports={(reports.data ?? []).filter((r) => r.detail)} defaultOpen /></QueryState>
        </TabsContent>
      </Tabs>
    </section>
  );
}
