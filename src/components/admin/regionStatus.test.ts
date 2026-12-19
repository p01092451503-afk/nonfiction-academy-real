import { describe, it, expect } from "vitest";
import { groupRegion, topBranches, watchBranches } from "./regionStatus";

const row = (department_name: string | null, country: string | null, avg_progress: number, completed_courses = 0, learning_minutes = 0) => ({ department_name, country, avg_progress, completed_courses, learning_minutes });

describe("이러닝 대시보드 국가·지점 집계", () => {
  it("국가별로 학습자 수와 평균을 내고, 국가가 비어 있으면 빈 키(미지정)로 묶는다", () => {
    const stats = groupRegion([row("한남", "KR", 100, 2, 60), row("삼청", "kr", 50, 0, 0), row("사무실", null, 0)], "country");
    const kr = stats.find((s) => s.key === "KR")!;
    expect(kr.learners).toBe(2);
    expect(kr.avgProgress).toBe(75);
    expect(kr.avgCompleted).toBe(1);
    expect(kr.avgMinutes).toBe(30);
    expect(stats.find((s) => s.key === "")!.learners).toBe(1);
  });

  it("학습 기록이 없는 회원도 인원에 포함하고, 소속 지점이 없는 회원은 지점 순위에서 뺀다", () => {
    const stats = groupRegion([row("한남", "KR", 80), row("한남", "KR", 0), row(null, null, 0)], "branch");
    expect(stats).toHaveLength(1);
    expect(stats[0].learners).toBe(2);
    expect(stats[0].avgProgress).toBe(40);
  });

  it("우수 지점은 평균 진행률 높은 순 5곳, 주의 필요 지점은 3명 이상 지점 중 낮은 순", () => {
    const rows = ["A", "B", "C", "D", "E", "F"].flatMap((name, i) => [row(name, "KR", i * 10), row(name, "KR", i * 10), row(name, "KR", i * 10)]);
    rows.push(row("작은지점", "KR", 0));
    const stats = groupRegion(rows, "branch");
    expect(topBranches(stats).map((s) => s.label)).toEqual(["F", "E", "D", "C", "B"]);
    expect(watchBranches(stats).map((s) => s.label)).toEqual(["A", "B", "C", "D", "E"]);
  });
});
