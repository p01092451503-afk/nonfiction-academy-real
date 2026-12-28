/**
 * 필수 과정 기준(2026-12-22 고객 회신 9번): 그 직원에게 수강 승인된 과정 중 필수로 지정된 것만.
 * 국가별 출시일 차이·미출시 때문에 공개된 필수 강의를 모두에게 일괄로 보여 주지 않습니다.
 */
export type MandatoryState = "not_started" | "in_progress" | "completed";

export const isMandatoryForLearner = (isMandatory: boolean | null | undefined, enrollmentStatus: string | null | undefined) =>
  Boolean(isMandatory) && enrollmentStatus === "approved";

export function mandatoryState(input: { completedAt?: string | null; contentCompleted: boolean; progress: number; contentStarted: boolean }): MandatoryState {
  // 다국어 차시 중 하나라도 완료하면 강의 완료로 봅니다(기존 기준).
  if (input.completedAt || input.contentCompleted) return "completed";
  return input.progress > 0 || input.contentStarted ? "in_progress" : "not_started";
}

/** 미완료 → 완료 순, 같은 쪽 안에서는 마감이 빠른 순(마감 없는 강의는 뒤). */
export function sortMandatory<T extends { state: MandatoryState; deadline: string | null }>(items: T[]): T[] {
  return [...items].sort((a, b) =>
    Number(a.state === "completed") - Number(b.state === "completed")
    || (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"));
}
