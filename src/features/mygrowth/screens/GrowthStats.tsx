import { growthText } from '@/features/mygrowth/localization';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { k } from '../uiText';
import { managementRoot } from '../roleViews';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from 'recharts';
import { CalendarCheck, ClipboardCheck, Clock, GraduationCap, Target, TrendingUp, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { QueryState } from './Shared';
import i18n from '@/i18n';
import { localizedMinutes } from '../localization/format';
import { formatMinutes } from './timeReport';
import { koreanToday } from '../resultEntry';
import { hours, pct, pctText, planFunnel, planStates, quickPeriod, statsSchema, totalMinutes } from './growthStats';

const ALL = 'all';
/** 한국어 화면은 「12시간 45분」, 다른 언어는 기존 분 표기를 쓴다. */
const timeText = (m: number) => ((i18n.language || 'ko').startsWith('ko') ? formatMinutes(m) : localizedMinutes(m));
const branchSchema = z.array(z.object({ branch_id: z.string(), branch_name: z.string() }));
const COLOR = { education: 'hsl(var(--chart-2))', field: 'hsl(var(--chart-1))', manager: 'hsl(var(--chart-4))', online: 'hsl(var(--chart-3))' };
const STATE_COLOR: Record<string, string> = { completed: 'hsl(var(--chart-3))', not_completed: 'hsl(var(--chart-6))', pending: 'hsl(var(--chart-4))', unwritten: 'hsl(var(--muted-foreground) / 0.35)' };

function Card({ title, sub, children, className = '' }: { title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return <section className={`min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5 ${className}`}><h2 className="font-semibold break-words">{title}</h2>{sub && <p className="mt-1 text-sm text-muted-foreground break-words">{sub}</p>}<div className="mt-4 min-w-0">{children}</div></section>;
}
function Meter({ value, color = 'hsl(var(--primary))' }: { value: number; color?: string }) {
  return <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color }} /></div>;
}

export default function GrowthStats() { useTranslation();
  const { user } = useUser();
  const root = managementRoot(useLocation().pathname);
  const today = koreanToday();
  const [params, setParams] = useSearchParams();
  const init = quickPeriod('year', today);
  const from = params.get('from') || init.from, to = params.get('to') || init.to;
  const branch = params.get('branch') || ALL;
  const unit = params.get('unit') === 'minutes' ? 'minutes' : 'sessions';
  const set = (next: Record<string, string>) => setParams(prev => { const p = new URLSearchParams(prev); Object.entries(next).forEach(([key, v]) => p.set(key, v)); return p; }, { replace: true });
  const valid = Boolean(from && to && from <= to);
  const branches = useQuery({ queryKey: ['mygrowth-team-branches', user?.id], enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false,
    queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_team_branches'); if (error) throw error; return branchSchema.parse(data); } });
  const q = useQuery({ queryKey: ['mygrowth-growth-stats', user?.id, from, to, branch], enabled: Boolean(user?.id) && valid, staleTime: 0, gcTime: 0, retry: false,
    queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_growth_stats', branch === ALL ? { _from: from, _to: to } : { _from: from, _to: to, _branch: branch }); if (error) throw error; return statsSchema.parse(data); } });
  const d = q.data; const t = d?.totals;
  const kinds: ChartConfig = { education: { label: growthText("오프라인 교육"), color: COLOR.education }, field: { label: growthText("트레이너 코칭"), color: COLOR.field }, manager: { label: growthText("스토어매니저 코칭"), color: COLOR.manager }, online: { label: growthText("온라인"), color: COLOR.online } };
  const monthly = (d?.monthly ?? []).map(m => ({ month: `${Number(m.month.slice(5))}${growthText("월")}`, education: unit === 'sessions' ? m.education_sessions : hours(m.education_minutes), field: unit === 'sessions' ? m.field_sessions : hours(m.field_minutes), manager: unit === 'sessions' ? m.manager_sessions : hours(m.manager_minutes) }));
  const branchChart = (d?.branches ?? []).map(b => ({ name: b.branch_name, online: hours(b.online_minutes), education: hours(b.education_minutes), field: hours(b.field_minutes), manager: hours(b.manager_minutes) }));
  const funnel = t ? planFunnel(t) : []; const states = t ? planStates(t).filter(s => s.value > 0) : [];
  const leaderMax = Math.max(1, ...(d?.leaders ?? []).map(l => l.minutes));
  const sessions = t ? t.education_sessions + t.field_sessions + t.manager_sessions : 0;
  const empty = t ? sessions === 0 && t.online_minutes === 0 : false;
  const kpis = t ? [
    { icon: CalendarCheck, label: growthText("교육·코칭 횟수"), value: `${sessions}${growthText("회")}`, sub: `${growthText("교육")} ${t.education_sessions} · ${growthText("코칭")} ${t.field_sessions + t.manager_sessions}` },
    { icon: Clock, label: growthText("교육·코칭 참석 시간"), value: timeText(totalMinutes(t)), sub: `${growthText("온라인")} ${timeText(t.online_minutes)}` },
    { icon: Users, label: growthText("코칭 받은 직원"), value: pctText(pct(t.coached, t.staff)), sub: `${t.coached} / ${t.staff}${growthText("명")}`, meter: pct(t.coached, t.staff) },
    { icon: GraduationCap, label: growthText("오프라인 교육 참석률"), value: pctText(pct(t.education_attended, t.education_targets)), sub: `${t.education_attended} / ${t.education_targets}${growthText("건")}`, meter: pct(t.education_attended, t.education_targets) },
    { icon: ClipboardCheck, label: growthText("실행 계획 작성률"), value: pctText(pct(t.plans_written, t.plans_needed)), sub: `${t.plans_written} / ${t.plans_needed}${growthText("건")}`, meter: pct(t.plans_written, t.plans_needed) },
    { icon: Target, label: growthText("이행완료율"), value: pctText(pct(t.plans_completed, t.plans_written)), sub: `${t.plans_completed} / ${t.plans_written}${growthText("건")}`, meter: pct(t.plans_completed, t.plans_written) },
  ] : [];
  return <div className="min-w-0 space-y-6">
    <header className="border-b-2 border-border/80 pb-4"><h1 className="flex min-w-0 items-center gap-2 text-xl sm:text-2xl font-semibold"><TrendingUp className="h-6 w-6 shrink-0" />{k('대시보드')}</h1><p className="text-muted-foreground mt-1">{growthText("교육·코칭·실행 계획 기록을 기간과 지점별로 모아 보여 줍니다.")}</p><div className="mt-3 flex min-w-0 flex-wrap gap-2"><Button asChild variant="outline" size="sm"><Link to={`${root}/workspace/team`}>{k('직원 성장 현황·후속 확인')}</Link></Button><Button asChild variant="outline" size="sm"><Link to={`${root}/reports`}>{k('교육·코칭 시간 보고서')}</Link></Button></div></header>
    <div className="grid min-w-0 gap-3 sm:grid-cols-3">
      <label className="min-w-0 text-sm">{growthText("시작일")}<Input type="date" value={from} max={to} onChange={e => set({ from: e.target.value })} className="mt-1" /></label>
      <label className="min-w-0 text-sm">{growthText("종료일")}<Input type="date" value={to} min={from} onChange={e => set({ to: e.target.value })} className="mt-1" /></label>
      <div className="min-w-0 text-sm">{growthText("지점")}<Select value={branch} onValueChange={v => set({ branch: v })}><SelectTrigger className="mt-1" aria-label={growthText("지점")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value={ALL}>{growthText("전체 지점")}</SelectItem>{(branches.data ?? []).map(b => <SelectItem key={b.branch_id} value={b.branch_id}>{b.branch_name}</SelectItem>)}</SelectContent></Select></div>
    </div>
    <div className="flex min-w-0 flex-wrap gap-2">{([['year', growthText("올해")], ['quarter', growthText("최근 3개월")], ['month', growthText("이번 달")]] as const).map(([kind, label]) => { const p = quickPeriod(kind, today); const on = p.from === from && p.to === to; return <Button key={kind} size="sm" variant={on ? 'default' : 'outline'} aria-pressed={on} onClick={() => set(p)}>{label}</Button>; })}</div>
    {!valid ? <p role="alert" className="text-sm text-destructive">{growthText("종료일은 시작일보다 빠를 수 없습니다.")}</p> : <QueryState query={q}>{d && t && <>
      <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">{kpis.map(kpi => <div key={kpi.label} className="min-w-0 rounded-xl border border-border bg-card p-4">
        <p className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground"><kpi.icon className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{kpi.label}</span></p>
        <p className="mt-2 text-2xl font-semibold tabular-nums">{kpi.value}</p>
        <p className="mt-1 text-xs text-muted-foreground break-words">{kpi.sub}</p>
        {kpi.meter !== undefined && <div className="mt-3"><Meter value={kpi.meter ?? 0} /></div>}
      </div>)}</div>
      {empty ? <p className="py-10 text-muted-foreground">{growthText("선택한 기간에 기록이 없습니다.")}</p> : <>
      <Card title={growthText("월별 추이")} sub={unit === 'sessions' ? growthText("달마다 진행한 교육·코칭 횟수입니다.") : growthText("달마다 직원이 참석한 시간의 합계입니다. (시간)")}>
        <div className="mb-3 flex gap-2" role="group" aria-label={growthText("표시 기준")}><Button size="sm" variant={unit === 'sessions' ? 'default' : 'outline'} aria-pressed={unit === 'sessions'} onClick={() => set({ unit: 'sessions' })}>{growthText("횟수")}</Button><Button size="sm" variant={unit === 'minutes' ? 'default' : 'outline'} aria-pressed={unit === 'minutes'} onClick={() => set({ unit: 'minutes' })}>{growthText("시간")}</Button></div>
        <ChartContainer config={kinds} className="aspect-auto h-[280px] w-full"><BarChart data={monthly} margin={{ left: -16, right: 8 }}><CartesianGrid vertical={false} /><XAxis dataKey="month" tickLine={false} axisLine={false} /><YAxis allowDecimals={unit === 'minutes'} tickLine={false} axisLine={false} /><ChartTooltip content={<ChartTooltipContent />} /><ChartLegend content={<ChartLegendContent />} />
          <Bar isAnimationActive={false} dataKey="education" stackId="a" fill="var(--color-education)" /><Bar isAnimationActive={false} dataKey="field" stackId="a" fill="var(--color-field)" /><Bar isAnimationActive={false} dataKey="manager" stackId="a" fill="var(--color-manager)" radius={[4, 4, 0, 0]} /></BarChart></ChartContainer>
      </Card>
      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        <Card title={growthText("실행 계획 진행 단계")} sub={growthText("코칭에 참석한 건수를 100%로 보고 각 단계까지 온 비율입니다.")}>
          <ol className="space-y-4">{funnel.map(s => <li key={s.key} className="min-w-0"><div className="flex min-w-0 items-baseline justify-between gap-3 text-sm"><span className="min-w-0 break-words font-medium">{growthText(s.label)}</span><span className="shrink-0 tabular-nums text-muted-foreground">{s.value}{growthText("건")} · {s.share}%</span></div><div className="mt-2"><Meter value={s.share} /></div></li>)}</ol>
        </Card>
        <Card title={growthText("실행 계획 현재 상태")} sub={growthText("판정은 이행완료·미이행 두 가지이며, 판정 뒤 계획을 고치면 판정 대기로 돌아갑니다.")}>
          {states.length === 0 ? <p className="py-6 text-sm text-muted-foreground">{growthText("선택한 기간에 기록이 없습니다.")}</p> : <div className="flex min-w-0 flex-wrap items-center gap-6">
            <ChartContainer config={{}} className="aspect-square h-[200px] shrink-0"><PieChart><ChartTooltip content={<ChartTooltipContent hideLabel />} /><Pie isAnimationActive={false} data={states.map(s => ({ ...s, name: growthText(s.label) }))} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} strokeWidth={2}>{states.map(s => <Cell key={s.key} fill={STATE_COLOR[s.key]} />)}</Pie></PieChart></ChartContainer>
            <ul className="min-w-0 flex-1 space-y-2 text-sm">{states.map(s => <li key={s.key} className="flex min-w-0 items-center justify-between gap-3"><span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: STATE_COLOR[s.key] }} /><span className="min-w-0 break-words">{growthText(s.label)}</span></span><span className="shrink-0 tabular-nums text-muted-foreground">{s.value}{growthText("건")} · {pctText(pct(s.value, t.plans_needed))}</span></li>)}</ul>
          </div>}
        </Card>
      </div>
      {d.branches.length > 0 && <Card title={growthText("지점별 비교")} sub={growthText("지점 직원이 참석한 시간의 합계입니다. (시간)")}>
        <ChartContainer config={kinds} className="aspect-auto w-full" style={{ height: Math.max(200, d.branches.length * 52 + 70) }}><BarChart data={branchChart} layout="vertical" margin={{ left: 8, right: 16 }}><CartesianGrid horizontal={false} /><XAxis type="number" tickLine={false} axisLine={false} /><YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} /><ChartTooltip content={<ChartTooltipContent />} /><ChartLegend content={<ChartLegendContent />} />
          <Bar isAnimationActive={false} dataKey="online" stackId="a" fill="var(--color-online)" /><Bar isAnimationActive={false} dataKey="education" stackId="a" fill="var(--color-education)" /><Bar isAnimationActive={false} dataKey="field" stackId="a" fill="var(--color-field)" /><Bar isAnimationActive={false} dataKey="manager" stackId="a" fill="var(--color-manager)" radius={[0, 4, 4, 0]} /></BarChart></ChartContainer>
        <div className="mt-4 min-w-0 overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr className="border-b-2 border-border/80 text-left text-muted-foreground"><th className="py-3 pr-3 font-medium">{growthText("지점")}</th><th className="py-3 pr-3 font-medium">{growthText("직원")}</th><th className="py-3 pr-3 font-medium">{growthText("코칭 받은 직원")}</th><th className="py-3 pr-3 font-medium">{growthText("1인당 교육·코칭 시간")}</th><th className="py-3 pr-3 font-medium">{growthText("실행 계획 작성률")}</th><th className="py-3 font-medium">{growthText("이행완료율")}</th></tr></thead>
          <tbody>{d.branches.map(b => { const cover = pct(b.coached, b.staff); return <tr key={b.branch_id} className="border-b-2 border-border/80"><td className="py-3 pr-3 break-words font-medium">{b.branch_name}</td><td className="py-3 pr-3 tabular-nums">{b.staff}{growthText("명")}</td><td className="py-3 pr-3"><div className="flex items-center gap-2"><span className="w-20 shrink-0 tabular-nums">{b.coached}{growthText("명")} · {pctText(cover)}</span><div className="w-20"><Meter value={cover ?? 0} /></div></div></td><td className="py-3 pr-3 tabular-nums">{b.staff ? timeText(Math.round(totalMinutes(b) / b.staff)) : '–'}</td><td className="py-3 pr-3 tabular-nums">{pctText(pct(b.plans_written, b.plans_needed))}</td><td className="py-3 tabular-nums">{pctText(pct(b.plans_completed, b.plans_written))}</td></tr>; })}</tbody></table></div>
      </Card>}
      {d.leaders.length > 0 && <Card title={growthText("담당자별 활동")} sub={growthText("교육과 코칭을 진행한 트레이너·스토어매니저의 진행 횟수, 만난 직원 수, 진행 시간입니다.")}>
        <ul className="space-y-4">{d.leaders.map(l => <li key={l.user_id} className="min-w-0"><div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm"><span className="min-w-0 break-words font-medium">{l.name}<span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">{l.role === 'trainer' ? growthText("트레이너") : growthText("스토어매니저")}</span></span><span className="shrink-0 tabular-nums text-muted-foreground">{l.sessions}{growthText("회")} · {l.employees}{growthText("명")} · {timeText(l.minutes)}</span></div><div className="mt-2"><Meter value={(l.minutes / leaderMax) * 100} color={l.role === 'trainer' ? COLOR.field : COLOR.manager} /></div></li>)}</ul>
      </Card>}
      </>}
      <p className="text-xs text-muted-foreground break-words">{growthText("시간 계산은 교육·코칭 시간 보고서와 같은 기준입니다. 교육·코칭은 참석으로 확인된 기록의 실제 진행 시간을 직원별로 더하고, 온라인은 학습 세션마다 최대 30분까지 더합니다. 지점은 직원의 현재 소속 기준이며 코칭 원문은 이 화면에 나오지 않습니다.")}</p>
    </>}</QueryState>}
  </div>;
}
