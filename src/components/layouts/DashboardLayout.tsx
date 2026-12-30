import MobileGrowthNav from '@/features/mygrowth/components/MobileGrowthNav';
import { growthText } from '@/features/mygrowth/localization';
import { k } from '@/features/mygrowth/uiText';
import { useState, useEffect, createContext, useContext } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ListChecks, ShieldCheck, BookOpen, ClipboardList, Users, Settings, Compass, UserCircle, ClipboardCheck,
  LogOut, Menu, X, ChevronRight, ChevronDown, GraduationCap, CalendarCheck, Activity, Building2, Bell, Megaphone, FileText, BarChart3, Video,
  PanelLeftClose, PanelLeftOpen, ChevronsLeftRight, ChevronsRightLeft, Languages, Layers, Archive, Smartphone,
  Info, Globe2, Database, BookMarked,
  Sprout,
  TrendingUp, UsersRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useUser } from "@/contexts/UserContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useSystemSettings } from "@/hooks/useSystemSettings";
import { supabase } from "@/integrations/supabase/client";
import { getTeacherRoleLabelKey } from "@/lib/teacherSubtype";
import LanguageToggle from "@/components/LanguageToggle";
import RoleSwitcher from "@/components/RoleSwitcher";
import NotificationBell from "@/components/NotificationBell";
import GuidedTourButton from "@/components/GuidedTourButton";
import nonfictionLogo from "@/assets/nonfiction-logo.png";
import { useMyGrowthAccess } from '@/features/mygrowth/useMyGrowthAccess';
import { usesAdminShell } from '@/features/mygrowth/access';
import { buildAdminMenu, buildConsoleMenu, buildEmployeeMenu, type MenuItemSpec } from './adminNavGroups';
import { useCapabilities } from '@/features/mygrowth/screens/data';
import { canOpenGrowthWork } from '@/features/mygrowth/rolePolicy';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NavItem {
  key: string;
  label: string;
  href: string;
  icon: React.ElementType;
  showNew?: boolean;
  tourId?: string;
  /** Items that cannot be hidden via system settings (e.g. dashboard, settings) */
  protected?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const MENU_ICONS: Record<string, React.ElementType> = {
  dashboard: LayoutDashboard, catalog: Compass, myTracks: Layers, board: FileText, appInstall: Smartphone, myPage: UserCircle,
  growthHome: Sprout, growthStaff: Users, growthTeam: Building2, growthFollowup: ClipboardCheck, growthManager: ClipboardCheck, growthReport: BarChart3,
  growthStats: TrendingUp, growthStaffStatus: Users, growthCourses: BookOpen, growthSurveys: ClipboardList, growthMaterials: FileText,
  growthVisitCoaching: ClipboardCheck, growthLeaderAdmin: UsersRound, growthLeader: UsersRound, growthTeamLearning: GraduationCap, growthLeaderFollowup: ClipboardList, growthCoachingAdmin: ClipboardCheck, growthAppointments: Building2, growthStatus: ListChecks, growthReviewAccess: ShieldCheck,
  courseManagement: BookOpen, learningManagement: GraduationCap, trackManagement: Layers, enrollmentManagement: ClipboardCheck,
  videoManagement: Video, i18nManagement: Languages, migrationRecords: Database, userManagement: Users, branchManagement: Building2,
  notificationManagement: Bell, announcementManagement: Megaphone, boardManagement: FileText, settings: Settings,
  platformUpdates: Megaphone, kpiIntegration: Activity, pwaSettings: Smartphone, systemInfo: Info, platformHealth: Activity, userManual: BookMarked,
};
const TOUR_IDS: Record<string, string> = {
  dashboard: "nav-dashboard", catalog: "nav-catalog", userManagement: "nav-user-mgmt", branchManagement: "nav-branch-mgmt",
  courseManagement: "nav-course-mgmt", enrollmentManagement: "nav-enrollment-mgmt", settings: "nav-settings",
};
/** 메뉴 설정에서 숨길 수 없는 항목. */
const PROTECTED_KEYS = new Set(["dashboard", "myPage", "settings"]);
const toNavItem = (spec: MenuItemSpec): NavItem => ({
  ...spec,
  icon: MENU_ICONS[spec.key] ?? FileText,
  tourId: TOUR_IDS[spec.key],
  protected: PROTECTED_KEYS.has(spec.key) || spec.key.startsWith("growth"),
});

interface DashboardLayoutProps {
  children: React.ReactNode;
  role?: "student" | "teacher" | "admin";
  contentClassName?: string;
}

/**
 * Lets a page rendered inside the layout (via <Outlet />) override the
 * <main> content className without owning the layout itself.
 */
const ContentClassContext = createContext<(cls?: string) => void>(() => {});
export const useContentClassName = (cls?: string) => {
  const set = useContext(ContentClassContext);
  useEffect(() => {
    set(cls);
    return () => set(undefined);
  }, [cls, set]);
};

const DashboardLayout = ({ children, role, contentClassName }: DashboardLayoutProps) => {
  const [outletContentClass, setOutletContentClass] = useState<string | undefined>(undefined);
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("sidebar-collapsed") === "true";
  });
  const [sidebarWide, setSidebarWide] = useState(() => {
    try { return localStorage.getItem("sidebar-wide") === "true"; } catch { return false; }
  });
  const toggleSidebarWidth = () => {
    setSidebarWide((previous) => {
      const next = !previous;
      try { localStorage.setItem("sidebar-wide", String(next)); } catch { /* noop */ }
      return next;
    });
  };
  const [hasNewBoardPost, setHasNewBoardPost] = useState(false);
  const { user, profile, signOut } = useUser();
  const { primaryRole, roles } = useUserRole();
  const { t, i18n } = useTranslation();
  const { teacherRoleEnabled, isMenuVisible } = useSystemSettings();

  const activeRole = role || primaryRole;
  const growth = useMyGrowthAccess();
  const capabilities = useCapabilities(growth.navigationAllowed);
  const caps = growth.navigationAllowed && !capabilities.isError ? capabilities.data : undefined;
  const isSeniorManager = activeRole === "student" && growth.navigationAllowed && !!caps?.manager;
  const trainerView = location.pathname.startsWith('/trainer/my-growth') && growth.navigationAllowed && !!caps?.trainer;
  // 관리자 권한도 가진 트레이너는 트레이너 주소에서도 기존 관리자 메뉴를 그대로 본다 (화면 구성만, 권한 부여 아님).
  const trainerAdminShell = usesAdminShell(roles, trainerView);
  const adminMenu = activeRole === "admin" || trainerAdminShell;
  // 2026-12-08 검수 E2·M1: 일반 사용자의 역할 전환을 없애고, 스토어매니저는 직원 메뉴와 매니저 메뉴를 함께 봅니다.
  // 기록 권한은 계속 서버가 판단합니다.
  const managerView = isSeniorManager;
  const leaderView = activeRole === "student" && growth.navigationAllowed && !!caps?.learning_leader;
  // 현재 활성 역할 컨텍스트를 sessionStorage에 저장 (역할 비종속 페이지에서 활용)
  useEffect(() => {
    if (role) {
      try { sessionStorage.setItem("lastDashboardRole", role); } catch {}
    }
  }, [role]);

  // Redirect away from teacher dashboard if teacher role is disabled
  useEffect(() => {
    if (activeRole === "teacher" && !teacherRoleEnabled) {
      navigate("/student", { replace: true });
    }
  }, [activeRole, teacherRoleEnabled, navigate]);

  // Admin UI는 항상 한국어로 고정 — 다국어 토글도 admin에서는 노출되지 않음
  useEffect(() => {
    if ((activeRole === "admin" || trainerView) && i18n.language !== "ko") {
      i18n.changeLanguage("ko");
    }
  }, [activeRole, trainerView, i18n]);

  const toggleCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem("sidebar-collapsed", String(next)); } catch { /* noop */ }
      return next;
    });
  };

  // Check for new board posts (published within last 24 hours)
  useEffect(() => {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const checkNewBoard = async () => {
      const { count } = await supabase
        .from("board_posts")
        .select("id", { count: "exact", head: true })
        .eq("is_published", true)
        .gte("created_at", since);
      setHasNewBoardPost((count ?? 0) > 0);
    };
    checkNewBoard();
  }, []);

  // Preload user avatar for instant rendering
  useEffect(() => {
    if (profile?.avatar_url) {
      const img = new Image();
      img.src = profile.avatar_url;
    }
  }, [profile?.avatar_url]);

  const teacherNav: NavItem[] = [
    { key: "dashboard", label: t("nav.dashboard"), href: "/teacher", icon: LayoutDashboard, tourId: "nav-dashboard", protected: true },
    // 강의 관리 메뉴는 러닝 리더에게 제공하지 않음 (관리자 전용)
    { key: "assignmentManagement", label: t("nav.assignmentManagement"), href: "/teacher/assignments", icon: ClipboardList, tourId: "nav-assignment-mgmt" },
    { key: "studentManagement", label: t("nav.studentManagement"), href: "/teacher/students", icon: Users, tourId: "nav-student-mgmt" },
    { key: "notificationManagement", label: t("nav.notificationManagement", "알림 관리"), href: "/teacher/notifications", icon: Bell },
    { key: "announcementManagement", label: t("nav.announcementManagement", "공지사항 관리"), href: "/teacher/announcements", icon: Megaphone },
    { key: "boardManagement", label: t("nav.boardManagement", "게시판 관리"), href: "/teacher/board", icon: FileText },
    { key: "attendanceManagement", label: t("nav.attendanceManagement"), href: "/teacher/attendance", icon: CalendarCheck },
    // 사용자 매뉴얼은 관리자 전용
  ];
  // Apply visibility rules from system settings
  const filterItems = (items: NavItem[], menuRole: string = activeRole) =>
    items.filter((it) => it.protected || isMenuVisible(menuRole as "student" | "teacher" | "admin", it.key));

  const isGrowthAdmin = activeRole === "admin" && !!caps?.can_appoint;
  const showGrowthAdminItems = isGrowthAdmin || trainerAdminShell;
  // 관리자 주소는 기존 분류, 트레이너 주소는 검수본 구성을 씁니다. 권한 조건은 그대로 유지합니다.
  const consoleView = adminMenu || trainerView;
  const growthCaps = trainerView || showGrowthAdminItems ? caps : undefined;
  const navGroups: NavGroup[] | null = consoleView
    ? (adminMenu && !trainerView ? buildAdminMenu : buildConsoleMenu)({
        adminAccess: adminMenu,
        // 트레이너 주소에서 들어왔으면 그 주소 안에서 이동해 현재 메뉴 표시가 유지된다.
        growthRoot: trainerView ? '/trainer/my-growth' : '/admin/my-growth',
        canAppoint: !!growthCaps?.can_appoint,
        canEducate: canOpenGrowthWork(growthCaps, 'can_educate'),
        administrator: !!growthCaps?.administrator,
      })
        .map((g) => ({ label: g.label, items: filterItems(g.items.map(toNavItem), "admin") }))
        .filter((g) => g.items.length > 0)
    : null;

  const employeeMenu = buildEmployeeMenu({
    reviewer: growth.navigationAllowed,
    manager: managerView,
    leader: leaderView,
    text: {
      learningHome: t("nav.learningHome", "학습 홈"),
      catalog: t("nav.courseCatalog"),
      myTracks: t("nav.myTracks", "내 학습 트랙"),
      board: t("nav.board", "게시판"),
      appInstall: t("nav.appInstall", "앱 설치"),
      myPage: t("nav.myPage"),
      storeGroup: k('매장 관리'),
      leaderGroup: k('러닝리더'),
      leaderFollowup: k('Learning Leader 팔로업'),
      staff: growthText("담당 직원"),
      team: growthText("매장 성장 현황"),
      plans: growthText("직원 계획·후속 확인"),
      managerCoaching: k('스토어매니저 코칭 등록'),
      report: growthText("교육·코칭 시간 보고서"),
    },
  });

  // Track collapsed groups (admin only)
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const toggleGroup = (label: string) =>
    setCollapsedGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  const roleLabel = trainerView ? '트레이너' : isGrowthAdmin && caps?.administrator ? '관리자' : isGrowthAdmin ? '트레이너'
    : managerView
      ? (leaderView ? '스토어매니저·러닝리더' : '스토어매니저')
    : leaderView ? '러닝리더'
    : activeRole === 'student' && growth.navigationAllowed ? '직원'
    : activeRole === "teacher"
    ? t(getTeacherRoleLabelKey(profile?.position))
    : t(`roles.${activeRole}`);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const initials = profile?.full_name
    ? profile.full_name.slice(0, 2)
    : "NF";

  const renderNavLink = (item: NavItem) => {
    const isActive = location.pathname === item.href.split('?')[0];
    // 마이그로스로 새로 생긴 메뉴 표시 (표시 전용)
    const isGrowthItem = item.key.startsWith('growth') && item.key !== 'growthHome';
    return (
      <Link key={item.href} to={item.href} onClick={() => setSidebarOpen(false)}
        className={`nav-item relative min-w-0 whitespace-nowrap ${isActive ? "nav-item-active" : ""} ${sidebarCollapsed ? "justify-center px-2" : ""}`}
        aria-current={isActive ? "page" : undefined}
        title={item.label}
        {...(item.tourId ? { "data-tour": item.tourId } : {})}>
        <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
        {!sidebarCollapsed && <span className="min-w-0 truncate">{item.label}</span>}
        {isGrowthItem && (sidebarCollapsed
          ? <span className="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full bg-primary/60" aria-hidden="true" />
          : <span className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${isActive ? "bg-primary-foreground/20 text-primary-foreground" : "bg-primary/10 text-primary"}`} title="My Growth" data-testid="growth-menu-mark"><Sprout className="h-2.5 w-2.5" strokeWidth={2.5} aria-hidden="true" /><span className="sr-only">My Growth</span></span>)}
        {!sidebarCollapsed && item.showNew && (
          <span className="shrink-0 ml-1.5 px-1.5 py-0.5 text-[10px] font-bold leading-none rounded bg-destructive text-destructive-foreground animate-pulse">
            NEW
          </span>
        )}
        {!sidebarCollapsed && isActive && <ChevronRight className="h-3.5 w-3.5 ml-auto shrink-0" aria-hidden="true" />}
        {sidebarCollapsed && item.showNew && (
          <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-destructive animate-pulse" aria-hidden="true" />
        )}
      </Link>
    );
  };

  return (
    <ContentClassContext.Provider value={setOutletContentClass}>
    <div className="flex min-w-0 min-h-screen bg-background">
      {sidebarOpen && (
        <div className="fixed inset-0 bg-foreground/20 backdrop-blur-sm z-40 lg:hidden" aria-hidden="true" onClick={() => setSidebarOpen(false)} />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen max-w-[calc(100vw-1.5rem)] shrink-0 bg-sidebar border-r border-sidebar-border flex min-w-0 flex-col transition-[transform,width] duration-300 motion-reduce:transition-none ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"} ${sidebarCollapsed ? "w-16" : sidebarWide ? "w-[28rem]" : "w-80"}`}
        role="navigation"
        aria-label={t("nav.mainNavigation", "메인 내비게이션")}
      >
        <div className={`${sidebarCollapsed ? "p-3 items-center" : "p-6 items-start"} flex flex-col relative transition-all`}>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors" aria-label={t("common.closeSidebar", "사이드바 닫기")}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          {sidebarCollapsed ? (
            <h1 className="font-display text-2xl tracking-wider text-sidebar-primary" aria-label="NONFICTION">N</h1>
          ) : (
            <>
              <img
                src={nonfictionLogo}
                alt="NONFICTION"
                className="h-[1.34rem] w-auto select-none"
                draggable={false}
              />
              <span className="mt-4 inline-block text-[11px] tracking-[0.1em] font-medium text-muted-foreground bg-accent px-2.5 py-0.5 rounded-full" aria-label={`${t("common.role", "역할")}: ${roleLabel}`}>
                {roleLabel}
              </span>
            </>
          )}
        </div>

        {!sidebarCollapsed && (
          <div className="flex justify-end px-3 pb-1">
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={toggleSidebarWidth}
                    aria-label={sidebarWide ? "메뉴 폭 줄이기" : "메뉴 폭 넓히기"} aria-pressed={sidebarWide}>
                    {sidebarWide ? <ChevronsRightLeft aria-hidden="true" /> : <ChevronsLeftRight aria-hidden="true" />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">{sidebarWide ? "메뉴 폭 줄이기" : "메뉴 폭 넓히기"}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        )}

        <nav className={`min-w-0 flex-1 overflow-x-hidden overflow-y-auto py-4 ${sidebarCollapsed ? "px-2 space-y-1" : "px-3 space-y-4"}`} data-tour="sidebar-nav" aria-label={t("nav.sideNavigation", "사이드 메뉴")}>
          {navGroups ? (
            navGroups.map((group) => {
              const isGroupCollapsed = !!collapsedGroups[group.label];
              return (
                <div key={group.label} className={sidebarCollapsed ? "" : "space-y-1"}>
                  {!sidebarCollapsed && (
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.label)}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 mb-0.5 rounded-full bg-foreground/10 text-[11px] font-semibold tracking-wide text-foreground/70 hover:bg-foreground/15 transition-colors"
                      aria-expanded={!isGroupCollapsed}
                    >
                      <span>{group.label}</span>
                      <ChevronRight className={`h-3.5 w-3.5 transition-transform ${isGroupCollapsed ? "" : "rotate-90"}`} aria-hidden="true" />
                    </button>
                  )}
                  {(sidebarCollapsed || !isGroupCollapsed) && (
                    <div className="space-y-0.5">
                      {group.items.map((item) => renderNavLink(item))}
                    </div>
                  )}
                </div>
              );
            })
          ) : activeRole === "teacher" ? (
            <div className="space-y-1">{filterItems(teacherNav).map((item) => renderNavLink(item))}</div>
          ) : (
            <div className="space-y-1">
              {employeeMenu.map((entry) => {
                if (entry.kind === "item") {
                  const [item] = filterItems([toNavItem(entry.item)], "student");
                  if (!item) return null;
                  return renderNavLink(item.key === "board" ? { ...item, showNew: hasNewBoardPost } : item);
                }
                const children = filterItems(entry.items.map(toNavItem), "student");
                const closed = !!collapsedGroups[entry.label];
                return (
                  <div key={entry.label} className="space-y-1">
                    {!sidebarCollapsed && (
                      <button type="button" onClick={() => toggleGroup(entry.label)} aria-expanded={!closed}
                        className="nav-item w-full min-w-0 justify-between whitespace-nowrap">
                        <span className="min-w-0 truncate">{entry.label}</span>
                        <ChevronRight className={`h-3.5 w-3.5 shrink-0 transition-transform ${closed ? "" : "rotate-90"}`} aria-hidden="true" />
                      </button>
                    )}
                    {(sidebarCollapsed || !closed) && (
                      <div className={sidebarCollapsed ? "space-y-1" : "ml-4 space-y-1 border-l border-sidebar-border pl-2"}>
                        {children.map((item) => renderNavLink(item))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-sidebar-border">
          <button onClick={handleSignOut} className={`nav-item min-w-0 whitespace-nowrap w-full text-muted-foreground hover:text-destructive ${sidebarCollapsed ? "justify-center px-2" : ""}`} aria-label={t("auth.logout")} title={t("auth.logout")}>
            <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span className="truncate">{t("auth.logout")}</span>}
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <header className={`sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border h-16 flex min-w-0 items-center ${isSeniorManager ? 'px-3 gap-2 sm:px-6 sm:gap-4' : 'px-6 gap-4'}`} role="banner">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-muted-foreground hover:text-foreground" aria-label={t("common.openSidebar", "메뉴 열기")}>
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            onClick={toggleCollapsed}
            className="hidden lg:inline-flex items-center justify-center h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            aria-label={sidebarCollapsed ? t("common.expandSidebar", "사이드바 펼치기") : t("common.collapseSidebar", "사이드바 접기")}
            title={sidebarCollapsed ? t("common.expandSidebar", "사이드바 펼치기") : t("common.collapseSidebar", "사이드바 접기")}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-5 w-5" aria-hidden="true" /> : <PanelLeftClose className="h-5 w-5" aria-hidden="true" />}
          </button>
          <div className="flex-1" />
          {/* <GuidedTourButton role={activeRole as "student" | "teacher" | "admin"} /> */}
          {!adminMenu && (
            <div data-tour="language-toggle"><LanguageToggle /></div>
          )}
          <RoleSwitcher />
          <div data-tour="notification-bell"><NotificationBell /></div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-2 pl-3 border-l border-border outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md py-1 pr-2 hover:bg-accent/40 transition-colors"
                data-tour="user-profile"
                aria-label={t("common.userMenu", "사용자 메뉴")}
              >
                <div
                  className="h-8 w-8 rounded-full bg-accent flex items-center justify-center text-xs font-semibold text-accent-foreground overflow-hidden"
                  role="img"
                  aria-label={profile?.full_name || t("common.user")}
                >
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt={profile?.full_name || t("common.user")} className="h-full w-full object-cover" fetchPriority="high" decoding="async" />
                  ) : (
                    <span aria-hidden="true">{initials}</span>
                  )}
                </div>
                <span className="hidden sm:inline text-sm font-medium text-foreground leading-none">
                  {profile?.full_name || t("common.user")}
                </span>
                <ChevronDown className="hidden sm:inline h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="px-2 py-2">
                <p className="text-sm font-semibold text-foreground leading-tight">{profile?.full_name || t("common.user")}</p>
                <p className="text-xs text-muted-foreground mt-0.5 capitalize">
                  {roleLabel}
                </p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate("/mypage")} className="cursor-pointer gap-2">
                <UserCircle className="h-4 w-4" aria-hidden="true" />
                {t("nav.myPage", "마이페이지")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleSignOut}
                className="cursor-pointer gap-2 text-destructive focus:text-destructive focus:bg-destructive/10"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {t("auth.logout", "로그아웃")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main className={`${outletContentClass || contentClassName || "flex-1 min-w-0 p-6 lg:p-8"} ${activeRole === "student" && growth.navigationAllowed ? "!pb-[calc(5rem+env(safe-area-inset-bottom))] lg:!pb-8" : ""}`} role="main">{children}</main>
        {activeRole === "student" && growth.navigationAllowed && !trainerView && <MobileGrowthNav />}
      </div>
    </div>
    </ContentClassContext.Provider>
  );
};

export default DashboardLayout;
