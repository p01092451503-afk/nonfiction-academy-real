import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Building2, ChevronRight, Users } from 'lucide-react';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { managementRoot } from '../roleViews';
import { k } from '../uiText';
import { Header, QueryState } from './Shared';
import { useStaffFeed } from './staffData';
import { countryKey, filterStaff, summarizeStores, type StaffGrowthRow } from './staffGrowth';

const rowSchema = z.object({
  user_id: z.string(), full_name: z.string(), branch_id: z.string(), branch_name: z.string(), country: z.string().nullable(),
  offline_attended: z.number(), trainer_coaching: z.number(), manager_coaching: z.number(),
  academy_enrolled: z.number().nullable(), academy_completed: z.number().nullable(), academy_avg_progress: z.number().nullable(),
});
const academySchema = z.array(z.object({ course_id: z.string(), title: z.string(), is_mandatory: z.boolean(), progress: z.number(), completed_on: z.string().nullable(), enrolled_on: z.string().nullable() }));
const COUNTRY: Record<string, string> = { KR: '한국', JP: '일본', HK: '홍콩', US: '미국', CN: '중국', TW: '대만' };
// 국가 기준은 지점의 국가 값입니다. 값이 비어 있는 지점은 「미지정」으로 보여 줍니다.
const countryName = (code: string) => (code ? k(COUNTRY[code] ?? code) : k('미지정'));
const validPeriod = (from: string, to: string) => !from || !to || from <= to;
const dash = (n: number | null, unit = '') => (n === null ? '—' : `${n}${unit}`);

function useStaffGrowth(from: string, to: string) {
  const { user } = useUser();
  return useQuery({
    queryKey: ['mygrowth-staff-growth', user?.id, from, to], enabled: Boolean(user?.id) && validPeriod(from, to), staleTime: 0, gcTime: 0, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('mygrowth_staff_growth_overview', { _from: from || undefined, _to: to || undefined });
      if (error) throw error;
      return z.array(rowSchema).parse(data) as StaffGrowthRow[];
    },
  });
}

/** 직원별 성장 현황: 검색(국가·매장·기간) → 매장 → 직원 목록 → 개인 현황. 조회 범위와 수치는 서버가 정합니다. */
export default function StaffGrowthStatus() { useTranslation();
  const root = `${managementRoot(useLocation().pathname)}/staff-growth`;
  const [params, setParams] = useSearchParams();
  const country = params.get('country') ?? 'all'; const store = params.get('store') ?? 'all';
  const from = params.get('from') ?? ''; const to = params.get('to') ?? ''; const q = params.get('q') ?? '';
  const update = (changes: Record<string, string>) => setParams(prev => { const next = new URLSearchParams(prev); for (const [key, value] of Object.entries(changes)) { if (!value || value === 'all') next.delete(key); else next.set(key, value); } return next; }, { replace: true });
  const query = useStaffGrowth(from, to);
  const rows = query.isError ? [] : query.data ?? [];
  const countries = [...new Set(rows.map(r => countryKey(r.country)))].sort();
  const storeOptions = summarizeStores(filterStaff(rows, { country }));
  const staff = filterStaff(rows, { country, store, q });
  const stores = summarizeStores(staff);
  const showStaff = store !== 'all' || Boolean(q.trim());
  const period = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) }).toString();
  return <section className="min-w-0 space-y-6">
    <Header title={k('직원별 성장 현황')} />
    <p className="text-sm text-muted-foreground">{k('매장을 선택하면 소속 직원이 보이고, 직원을 선택하면 개인 현황이 열립니다.')}</p>
    <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <div className="min-w-0 space-y-2"><Label htmlFor="sg-country">{k('국가')}</Label>
        <Select value={country} onValueChange={v => update({ country: v, store: 'all' })}><SelectTrigger id="sg-country"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{k('전체 국가')}</SelectItem>{countries.map(c => <SelectItem key={c || 'none'} value={c || 'none'}>{countryName(c)}</SelectItem>)}</SelectContent></Select></div>
      <div className="min-w-0 space-y-2"><Label htmlFor="sg-store">{k('매장')}</Label>
        <Select value={store} onValueChange={v => update({ store: v })}><SelectTrigger id="sg-store"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{k('전체 매장')}</SelectItem>{storeOptions.map(s => <SelectItem key={s.branch_id} value={s.branch_id}>{s.branch_name}</SelectItem>)}</SelectContent></Select></div>
      <div className="min-w-0 space-y-2"><Label htmlFor="sg-from">{k('기간 시작')}</Label><Input id="sg-from" type="date" value={from} max={to || undefined} onChange={e => update({ from: e.target.value })} /></div>
      <div className="min-w-0 space-y-2"><Label htmlFor="sg-to">{k('기간 끝')}</Label><Input id="sg-to" type="date" value={to} min={from || undefined} onChange={e => update({ to: e.target.value })} /></div>
      <div className="min-w-0 space-y-2"><Label htmlFor="sg-q">{k('직원 이름')}</Label><Input id="sg-q" value={q} placeholder={k('이름으로 찾기')} onChange={e => update({ q: e.target.value })} /></div>
    </div>
    {!validPeriod(from, to) ? <p role="alert" className="text-sm text-destructive">{k('기간 시작일이 끝나는 날보다 늦습니다.')}</p> : <QueryState query={query}>
      {!showStaff ? (stores.length === 0 ? <p className="py-10 text-muted-foreground">{k('조회 가능한 매장이 없습니다.')}</p> : <ul aria-label={k('매장 목록')} className="min-w-0">{stores.map(s => <li key={s.branch_id} className="border-b-2 border-border/80">
        <Button variant="ghost" className="h-auto w-full min-w-0 justify-start gap-3 whitespace-normal px-2 py-5 text-left" onClick={() => update({ store: s.branch_id })}>
          <Building2 className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1"><h2 className="font-semibold break-words">{s.branch_name}</h2>
            <p className="mt-1 text-sm text-muted-foreground break-words">{countryName(s.country)} · {k('직원 {{n}}명', { n: s.staff })} · {k('집합 교육')} {s.offline_attended} · {k('트레이너 코칭')} {s.trainer_coaching} · {k('스토어매니저 코칭')} {s.manager_coaching} · {k('아카데미 평균 진행률')} {dash(s.academy_avg_progress, '%')}</p></div>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Button></li>)}</ul>)
      : <div className="min-w-0 space-y-3">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-semibold"><Users className="h-5 w-5" aria-hidden="true" />{store !== 'all' ? stores[0]?.branch_name ?? k('직원 목록') : k('직원 목록')} <span className="text-sm font-normal text-muted-foreground">{k('직원 {{n}}명', { n: staff.length })}</span></h2><Button variant="outline" onClick={() => update({ store: 'all', q: '' })}>{k('매장 목록으로')}</Button></div>
        {staff.length === 0 ? <p className="py-10 text-muted-foreground">{k('조건에 맞는 직원이 없습니다.')}</p> : <div className="overflow-x-auto"><Table><TableHeader><TableRow>
          <TableHead>{k('이름')}</TableHead><TableHead>{k('매장')}</TableHead><TableHead className="text-right">{k('아카데미 완료')}</TableHead><TableHead className="text-right">{k('아카데미 평균 진행률')}</TableHead><TableHead className="text-right">{k('집합 교육')}</TableHead><TableHead className="text-right">{k('트레이너 코칭')}</TableHead><TableHead className="text-right">{k('스토어매니저 코칭')}</TableHead>
        </TableRow></TableHeader><TableBody>{staff.map(r => <TableRow key={r.user_id}>
          <TableCell className="whitespace-nowrap font-medium"><Link className="underline-offset-4 hover:underline" to={`${root}/${r.user_id}${period ? `?${period}` : ''}`}>{r.full_name}</Link></TableCell>
          <TableCell className="whitespace-nowrap text-muted-foreground">{r.branch_name}</TableCell>
          <TableCell className="text-right tabular-nums">{dash(r.academy_completed)}</TableCell><TableCell className="text-right tabular-nums">{dash(r.academy_avg_progress, '%')}</TableCell>
          <TableCell className="text-right tabular-nums">{r.offline_attended}</TableCell><TableCell className="text-right tabular-nums">{r.trainer_coaching}</TableCell><TableCell className="text-right tabular-nums">{r.manager_coaching}</TableCell>
        </TableRow>)}</TableBody></Table></div>}
      </div>}
    </QueryState>}
  </section>;
}

/** 개인 현황: 아카데미 수강, 집합 교육, 코칭 기록. 기록 상세는 기존 담당자 상세 화면을 엽니다. */
export function StaffGrowthPerson() { useTranslation();
  const base = managementRoot(useLocation().pathname);
  const { employee } = useParams(); const { user } = useUser(); const [params] = useSearchParams();
  const from = params.get('from') ?? ''; const to = params.get('to') ?? '';
  const overview = useStaffGrowth(from, to);
  const person = overview.isError ? undefined : overview.data?.find(r => r.user_id === employee);
  const academy = useQuery({ queryKey: ['mygrowth-staff-academy', user?.id, employee], enabled: Boolean(user?.id && employee), staleTime: 0, gcTime: 0, retry: false, queryFn: async () => {
    const { data, error } = await supabase.rpc('mygrowth_staff_academy', { _employee: employee! }); if (error) throw error; return academySchema.parse(data);
  }});
  const feed = useStaffFeed(employee);
  const records = (feed.isError ? [] : feed.data ?? []).filter(r => r.status === 'attended' && (!from || r.occurred_on >= from) && (!to || r.occurred_on <= to));
  const groups: [string, string][] = [['offline_training', k('집합 교육')], ['field_coaching', k('트레이너 코칭')], ['manager_coaching', k('스토어매니저 코칭')]];
  const back = `${base}/staff-growth?${new URLSearchParams({ ...(person ? { store: person.branch_id } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) }).toString()}`;
  return <section className="min-w-0 space-y-6">
    <Header title={k('개인 현황')} back={back} />
    <QueryState query={overview}>{!person ? <p role="alert">{k('조회 가능한 직원이 아닙니다.')}</p> : <>
      <div className="min-w-0"><h2 className="text-xl font-semibold break-words">{person.full_name}</h2><p className="mt-1 text-sm text-muted-foreground">{person.branch_name} · {countryName(countryKey(person.country))}{from || to ? ` · ${from || '…'} ~ ${to || '…'}` : ''}</p></div>
      <dl className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-5">{([[k('아카데미 완료'), dash(person.academy_completed)], [k('아카데미 평균 진행률'), dash(person.academy_avg_progress, '%')], [k('집합 교육'), String(person.offline_attended)], [k('트레이너 코칭'), String(person.trainer_coaching)], [k('스토어매니저 코칭'), String(person.manager_coaching)]] as [string, string][]).map(([label, value]) => <div key={label} className="min-w-0 rounded-lg border border-border bg-card p-3"><dd className="text-2xl font-semibold tabular-nums">{value}</dd><dt className="mt-1 text-xs text-muted-foreground sm:text-sm">{label}</dt></div>)}</dl>
      <section aria-label={k('논픽션 아카데미')} className="min-w-0 space-y-3"><h3 className="font-semibold">{k('논픽션 아카데미')}</h3>
        {academy.isPending ? <p className="text-sm text-muted-foreground">{k('불러오는 중입니다.')}</p> : academy.isError ? <p className="text-sm text-muted-foreground">{k('아카데미 수강 기록은 아카데미 관리자 권한이 있는 계정에서만 보입니다.')}</p> : academy.data.length === 0 ? <p className="text-sm text-muted-foreground">{k('수강한 강의가 없습니다.')}</p> : <ul className="min-w-0">{academy.data.map(c => <li key={c.course_id} className="flex min-w-0 flex-wrap items-center gap-3 border-b-2 border-border/80 py-3">
          <div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{c.title}{c.is_mandatory ? ` · ${k('필수')}` : ''}</p><p className="mt-1 text-xs text-muted-foreground">{c.completed_on ? `${k('완료')} ${c.completed_on}` : k('학습중')}</p></div>
          <div className="flex w-40 shrink-0 items-center gap-2"><Progress value={c.progress} className="h-2 flex-1" aria-label={`${c.title} ${k('진행률')}`} /><span className="w-10 text-right text-xs tabular-nums">{Math.round(c.progress)}%</span></div>
        </li>)}</ul>}
      </section>
      <QueryState query={feed}>{groups.map(([type, label]) => { const list = records.filter(r => r.record_type === type); return <section key={type} aria-label={label} className="min-w-0 space-y-3"><h3 className="font-semibold">{label} <span className="text-sm font-normal text-muted-foreground">{k('{{n}}건', { n: list.length })}</span></h3>
        {list.length === 0 ? <p className="text-sm text-muted-foreground">{k('이 기간에 기록이 없습니다.')}</p> : <ul className="min-w-0">{list.map(r => <li key={r.feed_key} className="border-b-2 border-border/80"><Link className="flex min-w-0 items-center gap-3 py-3" to={`${base}/workspace/staff/${employee}/detail/${r.training_id}`}><div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{r.title}</p><p className="mt-1 text-xs text-muted-foreground">{r.occurred_on}{r.trainer_name ? ` · ${r.trainer_name}` : ''}</p></div><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" /></Link></li>)}</ul>}
      </section>; })}</QueryState>
    </>}</QueryState>
  </section>;
}
