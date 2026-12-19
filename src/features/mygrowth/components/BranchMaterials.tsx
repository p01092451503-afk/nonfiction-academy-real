import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { FileText } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { k } from '../uiText';
import TrainingMaterials from './TrainingMaterials';

const schema = z.array(z.object({ training_id: z.string(), title: z.string(), training_date: z.string(), material_count: z.number() }));

/**
 * 참석하지 않은 집합 교육의 자료(2026-12-08 검수 T6). 서버가 현재 소속 지점 범위만 돌려줍니다.
 * TODO(고객 확인 대기): 교육의 국가·복수 매장 지정이 정해지면 대상 범위 기준으로 넓힙니다.
 */
export default function BranchMaterials() { useTranslation();
  const { user } = useUser();
  const query = useQuery({ queryKey: ['mygrowth-branch-materials', user?.id], enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false, queryFn: async () => {
    const { data, error } = await supabase.rpc('mygrowth_branch_material_trainings'); if (error) throw error; return schema.parse(data);
  }});
  // 목록을 확인하지 못하면 아무것도 보이지 않습니다(권한이 없을 때 빈 영역을 만들지 않음).
  if (query.isPending || query.isError || query.data.length === 0) return null;
  return <section aria-label={k("참석하지 않은 교육의 자료")} className="min-w-0 space-y-3 border-t-2 border-border/80 pt-6">
    <h2 className="flex min-w-0 items-center gap-2 font-semibold"><FileText className="h-5 w-5 shrink-0" aria-hidden="true" />{k("참석하지 않은 교육의 자료")}</h2>
    <p className="text-sm text-muted-foreground">{k("소속 지점에서 열린 교육 중 참석하지 않은 교육의 자료입니다.")}</p>
    <ul className="min-w-0">{query.data.map(item => <li key={item.training_id} className="min-w-0 border-b-2 border-border/80 py-4 last:border-b-0">
      <details className="min-w-0">
        <summary className="flex min-w-0 cursor-pointer flex-wrap items-baseline justify-between gap-2"><span className="min-w-0 break-words font-medium">{item.title}</span><span className="shrink-0 text-sm text-muted-foreground">{item.training_date} · {k("자료 {{n}}개", { n: item.material_count })}</span></summary>
        <div className="mt-3"><TrainingMaterials trainingId={item.training_id} /></div>
      </details>
    </li>)}</ul>
  </section>;
}
