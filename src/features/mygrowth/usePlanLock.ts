import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';

export function usePlanLock(planId: string | null) {
  const { user } = useUser();
  const query = useQuery({
    queryKey: ['mygrowth-followup', user?.id, planId], enabled: Boolean(planId && user?.id),
    staleTime: 0, gcTime: 0, retry: false, refetchInterval: 15000,
    queryFn: async () => {
      if (!planId) throw new Error('실행 계획이 없습니다.');
      const { data, error } = await supabase.rpc('mygrowth_followup_detail', { _plan_id: planId });
      if (error) throw error;
      const result = data as { version?: number; plan_locked?: boolean; can_edit?: boolean } | null;
      if (!result || typeof result.version !== 'number' || typeof result.can_edit !== 'boolean') throw new Error('잠금 상태를 확인하지 못했습니다.');
      return result;
    },
  });
  const locked = Boolean(planId && (query.data?.plan_locked ?? (query.data?.version ?? 0) > 0));
  return { locked, canEdit: !planId || (query.isSuccess && query.data?.can_edit === true) };
}