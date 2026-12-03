import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, Loader2, CheckCircle2, CircleSlash } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { accessSummary, accountRoles, reviewAccessSchema } from './reviewAccess';

const day = (v: string) => new Date(v).toLocaleDateString('ko-KR');
const rules = [
  '검수 명단에 등록된 계정에만 마이그로스 메뉴와 화면이 보입니다.',
  '명단 밖 계정은 주소를 직접 입력하거나 자료를 직접 요청해도 차단됩니다.',
  '이 화면에서는 명단을 바꿀 수 없습니다. 계정 추가·해제는 별도 요청으로만 처리합니다.',
  '로그인 화면에는 검수 계정 선택과 비밀번호 자동 입력이 없습니다.',
];

/** 읽기 전용: 어떤 계정에 마이그로스가 공개되어 있는지만 확인한다. */
export default function ReviewAccess() {
  const query = useQuery({ queryKey: ['mygrowth-review-access'], staleTime: 0, queryFn: async () => {
    const { data, error } = await supabase.rpc('mygrowth_review_access_overview');
    if (error) throw error;
    return reviewAccessSchema.parse(data);
  } });
  const data = query.data;
  const s = data ? accessSummary(data) : undefined;
  return <div className="min-w-0 space-y-8">
    <header className="border-b-2 border-border/80 pb-4 min-w-0">
      <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-semibold"><ShieldCheck className="h-6 w-6 shrink-0" />검수 계정 공개 현황</h1>
      <p className="text-muted-foreground mt-1">마이그로스가 보이는 계정과 보이지 않는 회원 수를 확인합니다.</p>
    </header>
    {query.isPending ? <p className="flex min-w-0 items-center gap-2 py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />공개 현황을 불러오는 중입니다.</p>
      : query.isError || !data || !s ? <div role="alert" className="space-y-3 py-8"><p>공개 현황을 확인하지 못했습니다. 조회 권한을 다시 확인해 주십시오.</p><Button variant="outline" onClick={() => void query.refetch()}>다시 확인</Button></div>
      : <>
        <section className="grid min-w-0 grid-cols-2 gap-4 lg:grid-cols-4" aria-label="공개 요약">
          {([['마이그로스 공개 계정', `${s.open}개`], ['비공개 회원', `${s.hidden}명`], ['회사 전체 회원', `${data.company_members}명`], ['명단에 있으나 열리지 않는 계정', `${s.blocked}개`]] as const).map(([label, value]) =>
            <div key={label} className="min-w-0 rounded-lg border border-border p-4"><p className="text-sm text-muted-foreground break-words">{label}</p><p className="text-2xl font-semibold">{value}</p></div>)}
        </section>
        <section className="min-w-0" aria-labelledby="review-accounts-title">
          <h2 id="review-accounts-title" className="font-semibold">검수 명단 계정 {s.listed}개</h2>
          {data.accounts.length === 0 ? <p className="py-8 text-muted-foreground">검수 명단에 등록된 계정이 없습니다. 마이그로스는 어떤 회원에게도 보이지 않습니다.</p>
            : <ul className="mt-2 min-w-0">{data.accounts.map(a => <li key={a.email} className="flex min-w-0 flex-wrap items-start justify-between gap-3 border-b-2 border-border/80 py-4">
              <div className="min-w-0">
                <p className="font-medium break-words">{a.full_name} <span className="font-normal text-muted-foreground">· {accountRoles(a).join(' · ')}</span></p>
                <p className="mt-1 text-sm text-muted-foreground break-all">{a.email}</p>
                <p className="mt-1 text-xs text-muted-foreground break-words">{a.branch_name ?? '소속 지점 없음'} · 등록 {day(a.registered_at)}</p>
              </div>
              <p className={`flex shrink-0 items-center gap-1 text-sm ${a.open ? '' : 'text-muted-foreground'}`}>{a.open ? <CheckCircle2 className="h-4 w-4" /> : <CircleSlash className="h-4 w-4" />}{a.open ? '공개 중' : '열리지 않음'}</p>
            </li>)}</ul>}
        </section>
        <section className="min-w-0" aria-labelledby="review-rules-title">
          <h2 id="review-rules-title" className="font-semibold">공개 기준</h2>
          <ul className="mt-2 min-w-0">{rules.map(r => <li key={r} className="border-b-2 border-border/80 py-3 text-sm text-muted-foreground break-words">{r}</li>)}</ul>
        </section>
      </>}
  </div>;
}
