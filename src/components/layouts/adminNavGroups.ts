/**
 * 사이드 메뉴 구성(2026-12-22 고객 회신 2·3번).
 * 화면에 무엇을 보여 줄지만 정하며 권한을 주지 않습니다. 각 화면의 접근은 기존 관리자 권한과 서버 범위가 따로 지킵니다.
 * 메뉴에서 뺀 화면은 파일과 주소를 그대로 둡니다.
 */
export interface MenuItemSpec {
  key: string;
  label: string;
  href: string;
}

export interface MenuGroupSpec {
  label: string;
  items: MenuItemSpec[];
}

export interface ConsoleMenuInput {
  /** 기존 아카데미 관리자 권한(관리자·최고관리자). 논픽션 아카데미·회원 조직 메뉴를 봅니다. */
  adminAccess: boolean;
  /** 마이그로스 메뉴가 향하는 주소 앞부분. */
  growthRoot: string;
  /** 서버가 확인한 마이그로스 권한. 검수 명단 밖 계정은 모두 false 입니다. */
  canAppoint: boolean;
  canEducate: boolean;
  administrator: boolean;
}

/** 트레이너(관리자) 메뉴. 순서와 이름은 검수본 27쪽 구성 그대로입니다. 항목이 없는 묶음은 나타나지 않습니다. */
export function buildConsoleMenu({ adminAccess, growthRoot, canAppoint, canEducate, administrator }: ConsoleMenuInput): MenuGroupSpec[] {
  const when = (allowed: boolean, ...items: MenuItemSpec[]) => (allowed ? items : []);
  const item = (key: string, label: string, href: string): MenuItemSpec => ({ key, label, href });

  const groups: MenuGroupSpec[] = [
    {
      label: "My Growth",
      items: when(canAppoint,
        item("growthStats", "대시보드", `${growthRoot}/stats`),
        item("growthStaffStatus", "직원별 성장 현황", `${growthRoot}/staff-growth`),
      ),
    },
    {
      label: "NONFICTION Academy",
      items: when(adminAccess,
        item("dashboard", "이러닝 대시보드", "/admin"),
        item("courseManagement", "온라인 강의 관리", "/admin/courses"),
        item("learningManagement", "학습 관리", "/admin/learning"),
        item("trackManagement", "학습 트랙 관리", "/admin/tracks"),
        item("enrollmentManagement", "수강승인", "/admin/enrollments"),
        item("videoManagement", "동영상 관리", "/admin/videos"),
        item("i18nManagement", "다국어 관리", "/admin/i18n"),
        item("migrationRecords", "이관 학습 이력", "/admin/migration-records"),
      ),
    },
    {
      label: "집합 교육",
      items: when(canAppoint,
        item("growthCourses", "과정 관리", `${growthRoot}/courses`),
        item("growthSurveys", "교육 피드백", `${growthRoot}/surveys`),
        item("growthMaterials", "교육 자료 관리", `${growthRoot}/materials`),
      ),
    },
    {
      label: "코칭",
      items: [
        ...when(canEducate, item("growthVisitCoaching", "트레이너 코칭 관리&등록", `${growthRoot}/workspace/coaching`)),
        ...when(administrator, item("growthCoachingAdmin", "스토어 매니저 코칭 관리", `${growthRoot}/workspace/manager-coaching`)),
        ...when(canAppoint, item("growthLeaderAdmin", "Learning Leader 관리", `${growthRoot}/learning-leader`)),
      ],
    },
    // TODO(회신 12번 대기): CXE 고객 경험 진단 묶음(전사&권역 대시보드 / 매장별 심층 분석 / 액션 플랜 & 코칭)은 화면을 만들 때 넣습니다.
    {
      label: "회원 조직",
      items: [
        ...when(adminAccess,
          item("userManagement", "직원관리", "/admin/users"),
          item("branchManagement", "지점 관리", "/admin/branches"),
        ),
        ...when(canAppoint, item("growthAppointments", "지점 담당자 지정", `${growthRoot}/workspace/assignments`)),
        // 기존 커뮤니케이션·시스템 메뉴는 회원 조직 맨 아래에 둡니다.
        ...when(adminAccess,
          item("notificationManagement", "알림 관리", "/admin/notifications"),
          item("announcementManagement", "공지사항 관리", "/admin/announcements"),
          item("boardManagement", "게시판 관리", "/admin/board"),
          item("settings", "설정", "/admin/settings"),
          item("platformUpdates", "플랫폼 업데이트 푸시", "/admin/platform-updates"),
          item("kpiIntegration", "외부 KPI 연동", "/admin/kpi"),
          item("pwaSettings", "PWA 앱 설정", "/admin/pwa-settings"),
          item("systemInfo", "시스템 정보", "/admin/system-info"),
          item("platformHealth", "플랫폼 자가진단", "/admin/platform-health"),
          item("userManual", "사용자 매뉴얼", "/manual"),
        ),
        ...when(canAppoint,
          item("growthStatus", "개발 현황 요약", `${growthRoot}/status`),
          item("growthReviewAccess", "검수 계정 공개 현황", `${growthRoot}/review-access`),
        ),
      ],
    },
  ];
  return groups.filter((group) => group.items.length > 0);
}

/** 기존 관리자 분류를 복원합니다. 항목·주소·권한 조건은 트레이너 구성과 동일하게 유지합니다. */
export function buildAdminMenu(input: ConsoleMenuInput): MenuGroupSpec[] {
  const items = buildConsoleMenu(input).flatMap((group) => group.items);
  const groups: { label: string; keys: string[] }[] = [
    { label: "인사이트", keys: ["dashboard"] },
    { label: "회원·조직", keys: ["userManagement", "branchManagement", "growthAppointments"] },
    { label: "콘텐츠", keys: ["courseManagement", "trackManagement", "videoManagement", "i18nManagement", "growthCourses", "growthMaterials"] },
    { label: "학습 운영", keys: ["enrollmentManagement", "learningManagement", "migrationRecords"] },
    { label: "교육·코칭 운영", keys: ["growthSurveys", "growthStats", "growthVisitCoaching", "growthCoachingAdmin", "growthLeaderAdmin", "growthStaffStatus"] },
    { label: "커뮤니케이션", keys: ["notificationManagement", "announcementManagement", "boardManagement"] },
    { label: "시스템", keys: ["settings", "platformUpdates", "kpiIntegration", "pwaSettings", "systemInfo", "platformHealth", "userManual", "growthStatus", "growthReviewAccess"] },
  ];
  return groups.map(({ label, keys }) => ({
    label,
    items: keys.flatMap((key) => items.filter((item) => item.key === key)),
  })).filter((group) => group.items.length > 0);
}

export const ACADEMY_GROUP_LABEL = "NONFICTION Academy";

export type EmployeeMenuEntry =
  | { kind: "item"; item: MenuItemSpec }
  | { kind: "group"; label: string; items: MenuItemSpec[] };

export interface EmployeeMenuInput {
  /** 검수 명단 계정 여부. false 면 My Growth 메뉴가 나타나지 않습니다. */
  reviewer: boolean;
  /** 서버가 확인한 스토어매니저 여부. */
  manager: boolean;
  /** 서버가 확인한 러닝리더 여부. */
  leader?: boolean;
  /** 화면 문구 함수(다국어). */
  text: { learningHome: string; catalog: string; myTracks: string; board: string; appInstall: string; myPage: string; storeGroup: string; staff: string; team: string; plans: string; managerCoaching: string; report: string; leaderGroup: string; leaderFollowup: string };
}

/**
 * 직원 메뉴: My Growth / NONFICTION Academy(학습 홈·강의 탐색·내 학습 트랙) / 게시판 / 앱 설치 / 마이페이지.
 * 러닝리더는 러닝리더 묶음, 스토어매니저는 매장 관리 묶음이 같은 메뉴 아래에 더해집니다(겸직자는 둘 다).
 */
export function buildEmployeeMenu({ reviewer, manager, leader, text }: EmployeeMenuInput): EmployeeMenuEntry[] {
  const item = (key: string, label: string, href: string): EmployeeMenuEntry => ({ kind: "item", item: { key, label, href } });
  const entries: EmployeeMenuEntry[] = [
    ...(reviewer ? [item("growthHome", "My Growth", "/my-growth")] : []),
    {
      kind: "group",
      label: ACADEMY_GROUP_LABEL,
      items: [
        { key: "dashboard", label: text.learningHome, href: "/student" },
        { key: "catalog", label: text.catalog, href: "/catalog" },
        { key: "myTracks", label: text.myTracks, href: "/student/tracks" },
      ],
    },
    item("board", text.board, "/student/board"),
    item("appInstall", text.appInstall, "/student/app-install"),
    item("myPage", text.myPage, "/mypage"),
  ];
  if (reviewer && leader) {
    entries.push({
      kind: "group",
      label: text.leaderGroup,
      items: [
        { key: "growthLeader", label: "Learning Leader", href: "/my-growth/learning-leader" },
        { key: "growthTeamLearning", label: "Team Learning", href: "/my-growth/team-learning" },
      ],
    });
  }
  if (reviewer && manager) {
    entries.push({
      kind: "group",
      label: text.storeGroup,
      items: [
        { key: "growthStaff", label: text.staff, href: "/my-growth/workspace/staff" },
        { key: "growthTeam", label: text.team, href: "/my-growth/workspace/team" },
        { key: "growthFollowup", label: text.plans, href: "/my-growth/workspace/plans" },
        { key: "growthLeaderFollowup", label: text.leaderFollowup, href: "/my-growth/leader-followup" },
        { key: "growthManager", label: text.managerCoaching, href: "/my-growth/workspace/manager-coaching" },
        { key: "growthReport", label: text.report, href: "/my-growth/reports" },
      ],
    });
  }
  return entries;
}
