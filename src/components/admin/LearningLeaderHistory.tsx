import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** 러닝리더 부여·해제 이력(관리자만 서버에서 내려옵니다). */
export default function LearningLeaderHistory({ userId }: { userId: string }) {
  const query = useQuery({
    queryKey: ["learning-leader-history", userId],
    staleTime: 0,
    gcTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_learning_leader_history", { _user_id: userId });
      if (error) throw error;
      return data ?? [];
    },
  });
  if (query.isPending) return null;
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">러닝리더 변경 이력</p>
      {query.isError ? (
        <p className="text-xs text-muted-foreground">이력을 불러오지 못했습니다.</p>
      ) : query.data.length === 0 ? (
        <p className="text-xs text-muted-foreground">변경 이력이 없습니다.</p>
      ) : (
        <ul className="max-h-24 min-w-0 overflow-y-auto">
          {query.data.map((row, index) => (
            <li key={`${row.occurred_at}-${index}`} className="border-b border-border py-1 text-xs text-muted-foreground break-words">
              {new Date(row.occurred_at).toLocaleString("ko-KR")} · {row.action === "grant" ? "부여" : "해제"} · {row.actor_name ?? "시스템"}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
