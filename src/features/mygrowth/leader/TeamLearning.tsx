import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { ArrowRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import DashboardMetricCards from '@/components/admin/DashboardMetricCards';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { k } from '../uiText';
import { Header, QueryState } from '../screens/Shared';

const filters = { years: [], months: [], countries: [], branch_ids: [] };
const learnerSchema = z.object({ user_id: z.string(), full_name: z.string().nullable(), total_enrollments: z.number().nullable(), completed_courses: z.number().nullable(), avg_progress: z.number().nullable(), learning_minutes: z.number().nullable() });

/** 기존 「러닝 리더」 화면의 지점 학습 현황을 압축한 화면. 범위는 기존 러닝 리더 조회 규칙(서버)을 그대로 씁니다. */
export default function TeamLearning() {
  const { user } = useUser();
  const [search, setSearch] = useState('');
  const query = useQuery({
    queryKey: ['mygrowth-team-learning', user?.id],
    enabled: Boolean(user?.id),
    staleTime: 0,
    gcTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('dashboard_learner_details', { p_filters: filters, p_leader_id: user!.id, p_sort_by: 'avg_progress', p_limit: 100000 });
      if (error) throw error;
      return z.array(learnerSchema).parse(data ?? []);
    },
  });
  const rows = (query.data ?? []).filter((r) => (r.full_name ?? '').toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <section className="growth-ui min-w-0 space-y-4">
      <Header title="Team Learning" back="/my-growth" />
      <p className="text-sm text-muted-foreground">{k('우리 지점의 논픽션 아카데미 학습 현황입니다.')}</p>
      <DashboardMetricCards filters={filters} leaderId={user?.id} compact />
      <Input aria-label={k('직원 이름 검색')} placeholder={k('직원 이름 검색')} value={search} onChange={(e) => setSearch(e.target.value)} />
      <QueryState query={query}>
        {rows.length ? (
          <ul className="min-w-0">{rows.map((row) => (
            <li key={row.user_id} className="min-w-0 space-y-2 border-b-2 border-border/80 py-3">
              <div className="flex min-w-0 items-baseline justify-between gap-3">
                <span className="min-w-0 break-words font-medium">{row.full_name}</span>
                <span className="shrink-0 text-sm tabular-nums">{Math.round(Number(row.avg_progress ?? 0))}%</span>
              </div>
              <Progress value={Number(row.avg_progress ?? 0)} className="h-1.5" aria-label={`${row.full_name} ${k('평균 진행률')}`} />
              <p className="text-xs text-muted-foreground">{k('수강 {{total}} · 완료 {{done}} · 학습 {{minutes}}분', { total: Number(row.total_enrollments ?? 0), done: Number(row.completed_courses ?? 0), minutes: Number(row.learning_minutes ?? 0) })}</p>
            </li>
          ))}</ul>
        ) : <p className="py-8 text-muted-foreground">{k('표시할 직원이 없습니다.')}</p>}
      </QueryState>
      <div className="flex justify-end"><Button asChild variant="outline"><Link to="/teacher">{k('러닝 리더 전체 화면')}<ArrowRight className="h-4 w-4" /></Link></Button></div>
    </section>
  );
}
