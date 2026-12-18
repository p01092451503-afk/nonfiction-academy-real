import { describe, it, expect } from "vitest";
import { learnerCsv } from "./learnerCsv";

const row = { full_name: "Kim", department_name: null, country: null, completed_courses: 0, avg_progress: 0, learning_minutes: 0, learning_days: 0, comment_count: 0, points_earned: 0 };

describe("학습자 상세 내려받기", () => {
  it("항목은 이름·소속·국가·완료강의·평균진행률·학습시간(분)·학습일·댓글·포인트 순서로 고정한다", () => {
    expect(learnerCsv([]).replace("\uFEFF", "")).toBe("이름,소속,국가,완료강의,평균진행률,학습시간(분),학습일,댓글,포인트");
  });
  it("학습 기록과 소속이 없는 회원도 한 줄로 나온다", () => {
    const lines = learnerCsv([row, { ...row, full_name: "Lee, A", learning_minutes: 12.6 }]).split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe("Kim,,,0,0,0,0,0,0");
    expect(lines[2]).toBe('"Lee, A",,,0,0,13,0,0,0');
  });
});
