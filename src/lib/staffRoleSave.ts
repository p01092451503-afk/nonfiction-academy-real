import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { RoleChangePlan } from "@/lib/staffRoles";

type AppRole = Database["public"]["Enums"]["app_role"];

async function insertRoles(userId: string, roles: string[]) {
  if (!roles.length) return;
  // 서버가 먼저 넣은 권한(예: 해제 뒤 학습자)이 있어도 오류 없이 지나갑니다.
  const { error } = await supabase.from("user_roles")
    .upsert(roles.map((role) => ({ user_id: userId, role: role as AppRole })), { onConflict: "user_id,role", ignoreDuplicates: true });
  if (error) throw error;
}

/**
 * 직함을 바꾸기 전에 실행합니다(러닝리더 이력이 정확히 남도록).
 * 새 권한을 먼저 넣어, 해제 뒤에 원하지 않은 학습자 권한이 덧붙지 않게 합니다.
 */
export async function applyRolesBeforeProfile(userId: string, plan: RoleChangePlan) {
  await insertRoles(userId, plan.add.filter((role) => role !== "teacher"));
  if (plan.leader === "revoke") {
    const { error } = await supabase.rpc("admin_set_learning_leader", { _user_id: userId, _grant: false });
    if (error) throw error;
  }
  if (plan.remove.length) {
    const { error } = await supabase.from("user_roles").delete().eq("user_id", userId).in("role", plan.remove as AppRole[]);
    if (error) throw error;
  }
}

/** 직함을 바꾼 뒤에 실행합니다. */
export async function applyRolesAfterProfile(userId: string, plan: RoleChangePlan) {
  await insertRoles(userId, plan.add.filter((role) => role === "teacher"));
  if (plan.leader === "grant") {
    const { error } = await supabase.rpc("admin_set_learning_leader", { _user_id: userId, _grant: true });
    if (error) throw error;
  }
}
