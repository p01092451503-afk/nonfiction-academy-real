import { Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { canAccessMyGrowth, existingHome, MY_GROWTH_ENABLED } from './access';
import MyGrowthScaffold, { AdminGrowthScaffold } from './pages/MyGrowthScaffold';
import { StaffGuard } from './screens/Workspace';

/** Fails closed: any error or missing answer from the server means no access. */
/** area=admin renders only education-team management screens inside the admin layout. */
export default function MyGrowthBoundary({ area = 'student' }: { area?: 'student' | 'admin' | 'trainer' } = {}) {
  const { user, roles, isLoading } = useUser();
  const userId = user?.id ?? null;
  const { data: confirmed, isLoading: checking, isFetching, isError } = useQuery({
    queryKey: ['mygrowth-reviewer', userId],
    enabled: MY_GROWTH_ENABLED && !!userId,
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 15_000,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_mygrowth_reviewer');
      if (error) return false;
      return data === true;
    },
  });
  // Background re-checks keep an already-confirmed screen mounted (no 15s blank/remount);
  // a negative or failed re-check still removes access immediately below.
  if (isLoading || (userId && (checking || (isFetching && confirmed !== true)))) return null;
  if (isError) return <Navigate to={user ? existingHome(roles) : '/'} replace />;
  if (!canAccessMyGrowth({ enabled: MY_GROWTH_ENABLED, verifiedUserId: userId, serverConfirmedReviewer: confirmed === true })) {
    return <Navigate to={user ? existingHome(roles) : '/'} replace />;
  }
  return area === 'trainer' ? <StaffGuard kind="trainer"><AdminGrowthScaffold /></StaffGuard> : area === 'admin' ? <AdminGrowthScaffold /> : <MyGrowthScaffold />;
}
