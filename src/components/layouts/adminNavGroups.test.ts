import { describe, expect, it } from "vitest";
import { buildAdminMenu, buildConsoleMenu, buildEmployeeMenu } from "./adminNavGroups";

const trainer = { adminAccess: true, growthRoot: "/admin/my-growth", canAppoint: true, canEducate: true, administrator: true };
const text = { learningHome: "학습 홈", catalog: "강의 탐색", myTracks: "내 학습 트랙", board: "게시판", appInstall: "앱 설치", myPage: "마이페이지", storeGroup: "매장 관리", staff: "담당 직원", team: "매장 성장 현황", plans: "직원 계획·후속 확인", managerCoaching: "스토어매니저 코칭 등록", report: "교육·코칭 시간 보고서", leaderGroup: "러닝리더", leaderFollowup: "Learning Leader 팔로업" };
const labels = (entries: ReturnType<typeof buildEmployeeMenu>) => entries.map((e) => (e.kind === "group" ? e.label : e.item.label));

describe("직원 메뉴", () => {
  it("My Growth·NONFICTION Academy·게시판·앱 설치·마이페이지 다섯 개만 보입니다", () => {
    const menu = buildEmployeeMenu({ reviewer: true, manager: false, text });
    expect(labels(menu)).toEqual(["My Growth", "NONFICTION Academy", "게시판", "앱 설치", "마이페이지"]);
    const academy = menu.find((e) => e.kind === "group");
    expect(academy?.kind === "group" && academy.items.map((i) => i.label)).toEqual(["학습 홈", "강의 탐색", "내 학습 트랙"]);
  });

  it("검수 명단 밖 직원에게는 My Growth 가 없습니다", () => {
    expect(labels(buildEmployeeMenu({ reviewer: false, manager: true, text }))).toEqual(["NONFICTION Academy", "게시판", "앱 설치", "마이페이지"]);
  });

  it("스토어매니저는 직원 메뉴에 매장 관리 묶음이 더해집니다", () => {
    const menu = buildEmployeeMenu({ reviewer: true, manager: true, text });
    expect(labels(menu)).toEqual(["My Growth", "NONFICTION Academy", "게시판", "앱 설치", "마이페이지", "매장 관리"]);
    const store = menu.at(-1);
    expect(store?.kind === "group" && store.items.map((i) => i.label)).toContain("Learning Leader 팔로업");
  });

  it("겸직자는 직원 메뉴에 러닝리더와 매장 관리 메뉴를 함께 봅니다", () => {
    const menu = buildEmployeeMenu({ reviewer: true, manager: true, leader: true, text });
    expect(labels(menu)).toEqual(["My Growth", "NONFICTION Academy", "게시판", "앱 설치", "마이페이지", "러닝리더", "매장 관리"]);
  });

  it("검수 명단 밖 러닝리더에게는 러닝리더 메뉴가 없습니다", () => {
    expect(labels(buildEmployeeMenu({ reviewer: false, manager: false, leader: true, text }))).toEqual(["NONFICTION Academy", "게시판", "앱 설치", "마이페이지"]);
  });
});

describe("기존 관리자 분류", () => {
  it("검수 명단 밖 관리자는 기존 여섯 분류를 봅니다", () => {
    const menu = buildAdminMenu({ ...trainer, canAppoint: false, canEducate: false, administrator: false });
    expect(menu.map((group) => group.label)).toEqual(["인사이트", "회원·조직", "콘텐츠", "학습 운영", "커뮤니케이션", "시스템"]);
    expect(menu.map((group) => group.items.map((item) => item.key))).toEqual([
      ["dashboard"], ["userManagement", "branchManagement"],
      ["courseManagement", "trackManagement", "videoManagement", "i18nManagement"],
      ["enrollmentManagement", "learningManagement", "migrationRecords"],
      ["notificationManagement", "announcementManagement", "boardManagement"],
      ["settings", "platformUpdates", "kpiIntegration", "pwaSettings", "systemInfo", "platformHealth", "userManual"],
    ]);
  });

  it("분류 복원은 항목·주소·권한 조건을 바꾸거나 중복시키지 않습니다", () => {
    for (const adminAccess of [true, false]) {
      for (const canAppoint of [true, false]) {
        for (const canEducate of [true, false]) {
          for (const administrator of [true, false]) {
            const input = { ...trainer, adminAccess, canAppoint, canEducate, administrator };
            const sorted = (menu: ReturnType<typeof buildConsoleMenu>) => menu.flatMap((group) => group.items).sort((a, b) => a.key.localeCompare(b.key));
            expect(sorted(buildAdminMenu(input))).toEqual(sorted(buildConsoleMenu(input)));
          }
        }
      }
    }
  });

  it("검수 관리자의 마이그로스 메뉴는 기존 분류 안에 배치합니다", () => {
    const menu = buildAdminMenu(trainer);
    expect(menu.map((group) => group.label)).toEqual(["인사이트", "회원·조직", "콘텐츠", "학습 운영", "교육·코칭 운영", "커뮤니케이션", "시스템"]);
    expect(menu.find((group) => group.label === "회원·조직")?.items.map((item) => item.key)).toContain("growthAppointments");
    expect(menu.find((group) => group.label === "교육·코칭 운영")?.items.map((item) => item.key)).toContain("growthLeaderAdmin");
  });
});

describe("트레이너 메뉴", () => {
  it("검수본 27쪽의 묶음·순서·이름 그대로입니다", () => {
    const menu = buildConsoleMenu(trainer);
    expect(menu.map((g) => g.label)).toEqual(["My Growth", "NONFICTION Academy", "집합 교육", "코칭", "회원 조직"]);
    expect(menu[0].items.map((i) => i.label)).toEqual(["대시보드", "직원별 성장 현황"]);
    expect(menu[1].items.map((i) => i.label)).toEqual(["이러닝 대시보드", "온라인 강의 관리", "학습 관리", "학습 트랙 관리", "수강승인", "동영상 관리", "다국어 관리", "이관 학습 이력"]);
    expect(menu[2].items.map((i) => i.label)).toEqual(["과정 관리", "교육 피드백", "교육 자료 관리"]);
    expect(menu[3].items.map((i) => i.label)).toEqual(["트레이너 코칭 관리&등록", "스토어 매니저 코칭 관리", "Learning Leader 관리"]);
    expect(menu[4].items.slice(0, 4).map((i) => i.label)).toEqual(["직원관리", "지점 관리", "지점 담당자 지정", "알림 관리"]);
  });

  it("구성에 없는 기존 메뉴는 보이지 않습니다", () => {
    const hrefs = buildConsoleMenu(trainer).flatMap((g) => g.items.map((i) => i.href));
    for (const hidden of ["/admin/attendance", "/admin/completion", "/admin/surveys", "/admin/video-health", "/admin/video-mobile-check", "/admin/my-growth/reports", "/admin/my-growth/workspace/team", "/admin/my-growth/workspace/plans"]) {
      expect(hrefs).not.toContain(hidden);
    }
  });

  it("검수 명단 밖 관리자에게는 마이그로스 메뉴가 하나도 없습니다", () => {
    const menu = buildConsoleMenu({ ...trainer, canAppoint: false, canEducate: false, administrator: false });
    expect(menu.map((g) => g.label)).toEqual(["NONFICTION Academy", "회원 조직"]);
    expect(menu.flatMap((g) => g.items).some((i) => i.key.startsWith("growth"))).toBe(false);
  });

  it("관리자 권한 없는 트레이너에게는 아카데미 관리 메뉴가 없습니다", () => {
    const menu = buildConsoleMenu({ ...trainer, adminAccess: false, administrator: false, growthRoot: "/trainer/my-growth" });
    expect(menu.flatMap((g) => g.items).every((i) => i.href.startsWith("/trainer/my-growth/"))).toBe(true);
  });
});
