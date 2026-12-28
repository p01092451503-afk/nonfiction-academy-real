import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { k } from '../uiText';
import { LIGHT_STEPS } from '../lightItems';

/** 「{연도}년 L.I.G.H.T. 코칭 이력」: 점 1개 = 코칭 피드백 1건, 선택한 연도 전체 누적. */
export default function LightHistory({ year }: { year: string }) {
  const { user } = useUser();
  const query = useQuery({
    queryKey: ['mygrowth-light-history', user?.id, year], enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false,
    queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_light_history', { _year: Number(year) }); if (error) throw error; return data ?? []; },
  });
  const title = k('{{year}}년 L.I.G.H.T. 코칭 이력', { year });
  return (
    <section aria-label={title} className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 className="font-semibold break-words">{title}</h2>
      {query.isError ? <p role="alert" className="text-sm text-muted-foreground">{k('코칭 이력을 불러오지 못했습니다.')}</p> : (
        <>
          <ul className="grid min-w-0 grid-cols-5 gap-2">
            {LIGHT_STEPS.map((step) => {
              const row = query.data?.find((item) => item.step === step);
              const keep = row?.keep_count ?? 0, problem = row?.problem_count ?? 0;
              return (
                <li key={step} aria-label={`${step}: Keep ${keep}, Problem ${problem}`} className="flex min-w-0 flex-col items-center gap-2">
                  <span className="text-sm font-semibold">{step}</span>
                  <span className="flex min-h-10 min-w-0 flex-wrap content-start justify-center gap-1" aria-hidden="true">
                    {Array.from({ length: keep }, (_, i) => <span key={`k${i}`} className="h-2.5 w-2.5 rounded-full bg-success" />)}
                    {Array.from({ length: problem }, (_, i) => <span key={`p${i}`} className="h-2.5 w-2.5 rounded-full bg-destructive" />)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="flex min-w-0 flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-success" />Keep</span>
            <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-destructive" />Problem</span>
          </p>
        </>
      )}
    </section>
  );
}
