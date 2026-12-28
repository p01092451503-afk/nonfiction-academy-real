import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { k } from '../uiText';
import { lightSections } from './lightSections';

/** 저장한 Keep/Problem/Try 항목. 항목이 없는 예전 코칭에는 아무것도 보이지 않습니다. */
export default function CoachingItems({ trainingId }: { trainingId: string }) {
  const { user } = useUser();
  const query = useQuery({
    queryKey: ['mygrowth-coaching-items', user?.id, trainingId], enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false,
    queryFn: async () => { const { data, error } = await supabase.rpc('mygrowth_coaching_items_for', { _training: trainingId }); if (error) throw error; return data ?? []; },
  });
  if (query.isError) return <p role="alert" className="text-sm text-muted-foreground">{k('Keep·Problem·Try 항목을 불러오지 못했습니다.')}</p>;
  if (!query.data?.length) return null;
  return (
    <div className="min-w-0 space-y-4">
      {lightSections().map(({ kind, title, dot }) => {
        const list = query.data.filter((item) => item.kind === kind);
        if (!list.length) return null;
        return (
          <section key={kind} className="min-w-0 space-y-2 border-b-2 border-border/80 pb-4">
            <h3 className="flex min-w-0 items-center gap-2 font-semibold"><span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />{title}</h3>
            <ul className="min-w-0 space-y-3">
              {list.map((item, index) => (
                <li key={`${item.step}-${index}`} className="flex min-w-0 gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border text-xs font-semibold">{item.step}</span>
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-wrap break-words text-sm font-medium">{item.observed}</p>
                    {item.feedback && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{item.feedback}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
