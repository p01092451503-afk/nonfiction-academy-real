import { describe, expect, it } from "vitest";
import { isLearningLeader, planRoleChanges } from "./staffRoles";

describe("러닝리더", () => {
  it("러닝 리더 권한이 있고 관리자·러닝매니저가 아닌 사람입니다(스토어매니저 겸직 가능)", () => {
    expect(isLearningLeader(["teacher"], null)).toBe(true);
    expect(isLearningLeader(["student", "teacher"], "스토어매니저")).toBe(true);
    expect(isLearningLeader(["teacher", "admin"], null)).toBe(false);
    expect(isLearningLeader(["teacher"], "러닝매니저")).toBe(false);
    expect(isLearningLeader(["student"], "러닝리더")).toBe(false);
  });

  it("부여·해제는 권한 검사 기능으로 처리하고 직접 저장에서 뺍니다", () => {
    expect(planRoleChanges(["student"], ["student", "teacher"], "", "러닝리더")).toEqual({ remove: [], add: [], leader: "grant" });
    expect(planRoleChanges(["student", "teacher"], ["student"], "러닝리더", "")).toEqual({ remove: [], add: [], leader: "revoke" });
  });

  it("다른 항목만 바꾸면 러닝리더 권한을 지웠다 다시 넣지 않습니다", () => {
    expect(planRoleChanges(["student", "teacher"], ["student", "teacher"], "러닝리더", "러닝리더")).toEqual({ remove: [], add: [], leader: null });
  });

  it("러닝매니저 지정은 러닝리더 부여가 아닙니다", () => {
    expect(planRoleChanges(["student"], ["student", "teacher"], "", "러닝매니저")).toEqual({ remove: [], add: ["teacher"], leader: null });
  });
});
