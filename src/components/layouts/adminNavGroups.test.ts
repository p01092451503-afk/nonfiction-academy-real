import { describe, expect, it } from "vitest";
import { buildAdminNavGroups } from "./adminNavGroups";

const growthGroup = { label: "마이그로스 관리" };
const adminGroups = [
  { label: "인사이트" },
  { label: "회원·조직" },
  { label: "콘텐츠" },
  { label: "학습 운영" },
  { label: "커뮤니케이션" },
  { label: "시스템" },
];

describe("buildAdminNavGroups", () => {
  it("본사 교육팀이면 마이그로스 관리 묶음이 최상단에 온다", () => {
    const result = buildAdminNavGroups(adminGroups, growthGroup);
    expect(result[0].label).toBe("마이그로스 관리");
    expect(result).toHaveLength(adminGroups.length + 1);
  });

  it("마이그로스 관리 아래는 기존 관리자 메뉴 순서가 그대로 유지된다", () => {
    const result = buildAdminNavGroups(adminGroups, growthGroup);
    expect(result.map((g) => g.label)).toEqual([
      "마이그로스 관리",
      "인사이트",
      "회원·조직",
      "콘텐츠",
      "학습 운영",
      "커뮤니케이션",
      "시스템",
    ]);
  });

  it("권한이 없으면 마이그로스 관리 묶음은 표시되지 않는다", () => {
    const result = buildAdminNavGroups(adminGroups, null);
    expect(result.map((g) => g.label)).not.toContain("마이그로스 관리");
    expect(result.map((g) => g.label)).toEqual(adminGroups.map((g) => g.label));
  });

  it("원본 배열을 바꾸지 않는다", () => {
    buildAdminNavGroups(adminGroups, growthGroup);
    expect(adminGroups[0].label).toBe("인사이트");
    expect(adminGroups).toHaveLength(6);
  });
});
