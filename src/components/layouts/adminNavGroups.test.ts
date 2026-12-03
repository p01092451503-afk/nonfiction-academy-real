import { describe, expect, it } from "vitest";
import { buildAdminNavGroups, GROWTH_FALLBACK_GROUP } from "./adminNavGroups";

const adminGroups = [
  { label: "인사이트", items: ["대시보드"] },
  { label: "회원·조직", items: ["회원 관리"] },
  { label: "콘텐츠", items: ["강의/평가 관리"] },
  { label: "학습 운영", items: ["수강 관리"] },
  { label: "커뮤니케이션", items: ["알림 관리"] },
  { label: "시스템", items: ["설정"] },
];
const growth = [
  { group: "인사이트", item: "교육·코칭 시간 보고서" },
  { group: "학습 운영", item: "본사 집합 교육" },
  { group: "학습 운영", item: "필드 코칭 기록" },
];
const labels = adminGroups.map((g) => g.label);

describe("buildAdminNavGroups", () => {
  it("마이그로스 메뉴는 별도 묶음 없이 기존 관리자 묶음 안에 들어간다", () => {
    const result = buildAdminNavGroups(adminGroups, growth);
    expect(result.map((g) => g.label)).toEqual(labels);
    expect(result[0].items).toEqual(["대시보드", "교육·코칭 시간 보고서"]);
    expect(result[3].items).toEqual(["수강 관리", "본사 집합 교육", "필드 코칭 기록"]);
  });

  it("기존 관리자 메뉴는 하나도 빠지지 않고 순서도 유지된다", () => {
    const result = buildAdminNavGroups(adminGroups, growth);
    adminGroups.forEach((g, i) => expect(result[i].items.slice(0, g.items.length)).toEqual(g.items));
  });

  it("마이그로스 권한이 없으면 기존 관리자 메뉴만 표시된다", () => {
    expect(buildAdminNavGroups(adminGroups, null)).toEqual(adminGroups);
    expect(buildAdminNavGroups(adminGroups, [])).toEqual(adminGroups);
  });

  it("들어갈 묶음이 없는 마이그로스 메뉴는 사라지지 않고 맨 아래 묶음에 모인다", () => {
    const result = buildAdminNavGroups(adminGroups, [{ group: "없는 묶음", item: "개발 현황 요약" }]);
    expect(result.map((g) => g.label)).toEqual([...labels, GROWTH_FALLBACK_GROUP]);
    expect(result[6].items).toEqual(["개발 현황 요약"]);
  });

  it("원본 배열을 바꾸지 않는다", () => {
    buildAdminNavGroups(adminGroups, growth);
    expect(adminGroups[0].items).toEqual(["대시보드"]);
    expect(adminGroups).toHaveLength(6);
  });
});
