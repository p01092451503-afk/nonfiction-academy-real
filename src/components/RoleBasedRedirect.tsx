import { Navigate } from "react-router-dom";
import { useUser } from "@/contexts/UserContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useSystemSettings } from "@/hooks/useSystemSettings";
import RouteSkeleton from "@/components/RouteSkeleton";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { canAccessMyGrowth, MY_GROWTH_ENABLED } from "@/features/mygrowth/access";
import { useCapabilities } from '@/features/mygrowth/screens/data';

const RoleBasedRedirect = () => {
  const { user, isLoading } = useUser();
  const { primaryRole } = useUserRole();
  const { teacherRoleEnabled, isLoading: settingsLoading } = useSystemSettings();
  const userId = user?.id ?? null;
  const reviewer = useQuery({
    queryKey: ["mygrowth-reviewer", userId],
    enabled: MY_GROWTH_ENABLED && !!userId && !isLoading,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("is_mygrowth_reviewer");
      return !error && data === true;
    },
  });
  const capabilities = useCapabilities(reviewer.data === true && !reviewer.isError);

  if (isLoading || settingsLoading || (MY_GROWTH_ENABLED && userId && reviewer.isFetching)) {
    return <RouteSkeleton />;
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (!reviewer.isError && canAccessMyGrowth({
    enabled: MY_GROWTH_ENABLED,
    verifiedUserId: userId,
    serverConfirmedReviewer: reviewer.data === true,
  })) {
    if (capabilities.isPending || capabilities.isFetching) return <RouteSkeleton />;
    if (!capabilities.isError && capabilities.data?.trainer === true) {
      return <Navigate to="/trainer/my-growth/workspace/training" replace />;
    }
    if (!capabilities.isError && capabilities.data?.administrator === true) {
      return <Navigate to="/admin/my-growth/status" replace />;
    }
    // 관리자 권한이 있는 검수 계정은 마이그로스가 합쳐진 관리자 화면에서 시작한다.
    return <Navigate to={primaryRole === "admin" ? "/admin" : "/my-growth"} replace />;
  }

  switch (primaryRole) {
    case "admin":
      return <Navigate to="/admin" replace />;
    case "teacher":
      return <Navigate to={teacherRoleEnabled ? "/teacher" : "/student"} replace />;
    default:
      return <Navigate to="/student" replace />;
  }
};

export default RoleBasedRedirect;
