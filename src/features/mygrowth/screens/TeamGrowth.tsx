import { growthText } from '@/features/mygrowth/localization';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { UsersRound, ChevronRight, Search, Download, Loader2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { buildTeamWorkbook } from './teamExport';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { QueryState, PendingNotice } from './Shared';
import { managementRoot } from '../roleViews';
import { useCapabilities } from './data';
import { teamRowSchema, branchSchema, planLabel, teamTotals, filterTeamRows, type TeamFilter } from './teamData';

const ALL = 'all';
export default function TeamGrowth({ initialBranch, employeeId, embedded = false, display = 'growth' }: { initialBranch?: string; employeeId?: string; embedded?: boolean; display?: 'growth' | 'online' | 'offline' | 'coaching' | 'plans' } = {}) { useTranslation();
  const root = managementRoot(useLocation().pathname);
  const { user } = useUser(); const caps = useCapabilities(); const edu = Boolean(caps.data?.can_appoint);
  const [branch, setBranch] = useState(initialBranch ?? ALL);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<TeamFilter>('all');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const branches = useQuery({ queryKey: ['mygrowth-team-branches', user?.id], enabled: Boolean(user?.id) && edu, staleTime: 0, gcTime: 0, retry: false,
    queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_team_branches'); if (error) throw error; return branchSchema.parse(data); } });
  const q = useQuery({ queryKey: ['mygrowth-team-summary', user?.id, edu, branch], enabled: Boolean(user?.id) && caps.isSuccess, staleTime: 0, gcTime: 0, retry: false, refetchInterval: 15000,
    queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_team_summary', edu && branch !== ALL ? { _branch: branch } : {}); if (error) throw error; return z.array(teamRowSchema).parse(data); } });
  const rows = q.isError ? [] : (q.data ?? []).filter(r => !employeeId || r.user_id === employeeId); const t = teamTotals(rows);
  const visibleRows = filterTeamRows(rows, search, filter);
  const download = async () => {
    if (exporting || !user?.id || !caps.isSuccess) return;
    setExporting(true); setExportError(false);
    try {
      const scope = await caps.refetch();
      if (scope.isError || !scope.data || !(scope.data.can_appoint || scope.data.trainer || scope.data.manager)) throw new Error('scope');
      const currentEdu = Boolean(scope.data.can_appoint);
      const { data, error } = await supabase.rpc('mygrowth_team_summary', currentEdu && branch !== ALL ? { _branch: branch } : {});
      if (error) throw error;
      const current = filterTeamRows(z.array(teamRowSchema).parse(data).filter(row => !employeeId || row.user_id === employeeId), search, filter);
      if (!current.length) throw new Error('empty');
      const workbook = buildTeamWorkbook(current, [growthText('이름'), growthText('지점'), growthText('온라인 강의'), growthText('수료'), growthText('참석 대상'), growthText('참석'), growthText('필드 코칭'), growthText('스토어매니저 필드 코칭'), growthText('실행 계획 대상'), growthText('작성됨'), growthText('미작성 실행 계획'), growthText('후속 확인 필요')], [
        [growthText('지점'), currentEdu && branch === ALL ? growthText('전체 지점') : current[0]?.branch_name ?? ''],
        [growthText('직원 이름 검색'), search.trim()], [growthText('조회 상태'), growthText(filter === 'all' ? '전체' : filter === 'missing' ? '미작성 실행 계획' : '후속 확인 필요')],
        [growthText('스토어매니저 필드 코칭'), growthText(currentEdu ? '트레이너 열람' : '현재 담당 직원 범위')],
      ], currentEdu || Boolean(scope.data.manager));
      const url = URL.createObjectURL(new Blob([XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const link = document.createElement('a'); link.href = url; link.download = '팀성장현황.xlsx'; document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setExportError(true); } finally { setExporting(false); }
  };
  return <section className="min-w-0 space-y-6">
    {!embedded && <header className="border-b-2 border-border/80 pb-4"><h1 className="flex items-center gap-2 text-xl sm:text-2xl font-semibold"><UsersRound className="h-6 w-6"/>{growthText("팀 성장 현황")}</h1><p className="text-muted-foreground mt-1">{edu ? growthText("트레이너: 지점을 골라 볼 수 있습니다.") : growthText("지정 담당자: 본인 소속 지점 직원만 보입니다.")} {growthText("기존 기록을 모아 보여주는 읽기 전용 화면입니다.")}</p></header>}
    {edu && !embedded && <div className="min-w-0 max-w-xs text-sm">{growthText("지점")}<Select value={branch} onValueChange={setBranch}><SelectTrigger className="mt-1" aria-label={growthText("지점 선택")}><SelectValue/></SelectTrigger><SelectContent><SelectItem value={ALL}>{growthText("전체 지점")}</SelectItem>{(branches.data ?? []).map(b => <SelectItem key={b.branch_id} value={b.branch_id}>{b.branch_name}</SelectItem>)}</SelectContent></Select></div>}
    <QueryState query={q}>
      {display === 'growth' && <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">{[[growthText("직원"), `${t.people}${growthText("명")}`], [growthText("코칭(참석)"), `${t.coaching}${growthText("회")}`], [growthText("미작성 실행 계획"), `${t.missingPlans}${growthText("건")}`], [growthText("후속 확인 필요"), `${t.followup}${growthText("건")}`]].map(([k, v]) => <div key={k} className="min-w-0 rounded-lg border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{k}</p><p className="mt-2 text-lg font-semibold">{v}</p></div>)}</div>}
      {!employeeId && <div className="flex min-w-0 flex-wrap items-center gap-3">
        <div className="relative min-w-0 w-full sm:max-w-xs"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input aria-label={growthText('직원 이름 검색')} placeholder={growthText('직원 이름 검색')} className="pl-9" value={search} onChange={e => setSearch(e.target.value)}/></div>
        <Tabs value={filter} onValueChange={value => { if (value === 'all' || value === 'missing' || value === 'followup') setFilter(value); }} className="min-w-0 w-full sm:w-auto"><TabsList aria-label={growthText('조회 상태')} className="h-auto flex w-full flex-wrap justify-start"><TabsTrigger value="all">{growthText('전체')}</TabsTrigger><TabsTrigger value="missing">{growthText('미작성 실행 계획')}</TabsTrigger><TabsTrigger value="followup">{growthText('후속 확인 필요')}</TabsTrigger></TabsList></Tabs>
      </div>}
      {!embedded && <div className="flex min-w-0 flex-wrap items-center gap-3"><Button variant="outline" disabled={exporting || q.isFetching || q.isError || visibleRows.length === 0} onClick={download}>{exporting ? <Loader2 className="h-4 w-4 animate-spin"/> : <Download className="h-4 w-4"/>}{growthText('내려받기')}</Button>{exportError && <p role="alert" className="text-sm text-destructive">{growthText('파일을 내려받지 못했습니다. 현재 참석·소속·담당 권한을 다시 확인하십시오.')}</p>}</div>}
      {visibleRows.length === 0 ? <p className="py-10 text-muted-foreground">{growthText(rows.length === 0 ? "표시할 직원이 없습니다." : '검색 조건에 맞는 직원이 없습니다.')}</p> : <ul aria-label={growthText('팀 성장 현황')} className="min-w-0">{visibleRows.map(r => {
        const body = <div className="grid min-w-0 w-full gap-3 text-left sm:grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(0,1fr))] sm:items-center">
          <div className="min-w-0"><p className="font-semibold break-words">{r.full_name}{r.is_senior && <span className="ml-2 text-xs font-normal text-muted-foreground">{growthText("스토어매니저")}</span>}</p><p className="text-xs text-muted-foreground break-words">{r.branch_name}</p></div>
          {['growth', 'online'].includes(display) && <div className="min-w-0"><p className="text-xs text-muted-foreground">{growthText("온라인 학습")}</p><p className="text-sm">{growthText("수료")} {r.courses_completed}/{r.courses}</p></div>}
          {['growth', 'offline'].includes(display) && <div className="min-w-0"><p className="text-xs text-muted-foreground">{growthText("오프라인 교육")}</p><p className="text-sm">{growthText("참석")} {r.offline_attended}/{r.offline_targets}</p></div>}
          {['growth', 'coaching'].includes(display) && <div className="min-w-0"><p className="text-xs text-muted-foreground">{growthText("코칭")}</p><p className="text-sm break-words">{growthText("트레이너")} {r.field_coaching}</p><p className="text-sm break-words">{growthText("스토어매니저")} {r.manager_coaching}</p></div>}
          {['growth', 'plans'].includes(display) && <div className="min-w-0"><p className="text-xs text-muted-foreground">{growthText("실행 계획 · 후속")}</p><p className="text-sm">{planLabel(r)} {growthText("· 확인 필요")} {r.followup_needed}</p></div>}
        </div>;
        return <li key={r.user_id} className="border-b-2 border-border/80">{r.can_open ? <Button asChild variant="ghost" className="h-auto w-full min-w-0 justify-between whitespace-normal px-2 py-4"><Link to={`${edu ? root : '/my-growth'}/workspace/staff/${r.user_id}`} aria-label={`${r.full_name} ${growthText("성장 상세")}`}>{body}<ChevronRight className="h-4 w-4 shrink-0"/></Link></Button> : <div className="px-2 py-4">{body}</div>}</li>;
      })}</ul>}
      <p className="text-sm text-muted-foreground">트레이너는 코칭 시간과 원문을 열람합니다. 스토어매니저는 현재 담당 직원의 이전 지점 기록까지 확인합니다.</p>
    </QueryState>
  </section>;
}
