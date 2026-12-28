import { describe, expect, it } from "vitest";
import { isMandatoryForLearner, mandatoryState, sortMandatory } from "./mandatoryCourses";

describe("필수 과정", () => {
  it("수강 승인된 필수 과정만 그 직원의 필수 과정입니다", () => {
    expect(isMandatoryForLearner(true, "approved")).toBe(true);
    expect(isMandatoryForLearner(true, "pending")).toBe(false);
    expect(isMandatoryForLearner(true, undefined)).toBe(false);
    expect(isMandatoryForLearner(false, "approved")).toBe(false);
  });
  it("승인됐지만 시작하지 않은 강의는 미시작입니다", () => {
    expect(mandatoryState({ contentCompleted: false, progress: 0, contentStarted: false })).toBe("not_started");
    expect(mandatoryState({ contentCompleted: false, progress: 0, contentStarted: true })).toBe("in_progress");
    expect(mandatoryState({ contentCompleted: true, progress: 0, contentStarted: true })).toBe("completed");
    expect(mandatoryState({ completedAt: "2026-12-01", contentCompleted: false, progress: 100, contentStarted: false })).toBe("completed");
  });
  it("미완료가 먼저, 완료가 뒤에 옵니다", () => {
    const items = [{ state: "completed" as const, deadline: "2026-01-01" }, { state: "not_started" as const, deadline: null }, { state: "in_progress" as const, deadline: "2026-12-31" }];
    expect(sortMandatory(items).map((i) => i.state)).toEqual(["in_progress", "not_started", "completed"]);
  });
});
