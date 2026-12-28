import { isLearningManagerPosition } from "@/lib/teacherSubtype";

/** 러닝리더 = 「러닝 리더」 권한이 있고 관리자·러닝매니저가 아닌 사람. 서버의 is_learning_leader 와 같은 기준입니다. */
export function isLearningLeader(roles: readonly string[], position?: string | null): boolean {
  return roles.includes("teacher") && !roles.includes("admin") && !roles.includes("super_admin") && !isLearningManagerPosition(position);
}

export interface RoleChangePlan {
  /** 직접 지울 권한(러닝리더 해제는 여기에 넣지 않습니다). */
  remove: string[];
  /** 직접 넣을 권한. */
  add: string[];
  /** 서버의 권한 검사 기능으로 처리할 러닝리더 부여·해제. */
  leader: "grant" | "revoke" | null;
}

/** 바뀐 권한만 저장합니다. 그대로인 권한을 지웠다 다시 넣지 않아 러닝리더 이력에 헛기록이 남지 않습니다. */
export function planRoleChanges(current: readonly string[], desired: readonly string[], currentPosition?: string | null, nextPosition?: string | null): RoleChangePlan {
  const have = new Set(current.filter((role) => role !== "super_admin"));
  const want = new Set(desired.filter((role) => role !== "super_admin"));
  const remove = [...have].filter((role) => !want.has(role));
  const add = [...want].filter((role) => !have.has(role));
  const wasLeader = isLearningLeader(current, currentPosition);
  const willBeLeader = isLearningLeader(desired, nextPosition);
  let leader: RoleChangePlan["leader"] = null;
  if (wasLeader && !want.has("teacher")) leader = "revoke";
  else if (!wasLeader && willBeLeader && !have.has("teacher")) leader = "grant";
  return {
    remove: leader === "revoke" ? remove.filter((role) => role !== "teacher") : remove,
    add: leader === "grant" ? add.filter((role) => role !== "teacher") : add,
    leader,
  };
}
