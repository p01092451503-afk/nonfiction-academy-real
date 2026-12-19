import { useMemo, useState } from "react";
import { Play, BarChart3, ChevronRight, RotateCcw } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useUser } from "@/contexts/UserContext";
import { supabase } from "@/integrations/supabase/client";
import { useTranslation } from "react-i18next";
import { normalizeLang } from "@/lib/i18nLang";
import { localizeCourse } from "@/lib/i18nCourse";
import { computeCourseProgress } from "@/lib/courseCompletion";
import { MultiSelectPopover } from "@/components/ui/MultiSelectPopover";

import GrowthHome from "@/features/mygrowth/screens/Home";
import HomeTasks from "@/features/mygrowth/screens/HomeTasks";
import { useMyGrowthAccess } from "@/features/mygrowth/useMyGrowthAccess";

const StudentDashboard = () => {
  const growth = useMyGrowthAccess();
  const { user, profile } = useUser();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const lang = normalizeLang(i18n.language);
  const displayName = profile?.full_name || t("common.user");

  // ── 개인 통계 기간 필터 (년도/월) ──
  const CURRENT_YEAR = new Date().getFullYear();
  const YEAR_OPTIONS = Array.from({ length: 5 }, (_, i) => ({ id: String(CURRENT_YEAR - i), label: String(CURRENT_YEAR - i) }));
  const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => ({ id: String(i + 1), label: String(i + 1) }));
  const [periodYears, setPeriodYears] = useState<string[]>([]);
  const [periodMonths, setPeriodMonths] = useState<string[]>([]);
  const [showAllMandatory, setShowAllMandatory] = useState(false);

  // Build date ranges (UTC) for the selected years × months. Empty => no filter.
  const periodRanges = useMemo(() => {
    const years = periodYears.length ? periodYears.map(Number) : [];
    const months = periodMonths.length ? periodMonths.map(Number) : [];
    if (!years.length && !months.length) return null;
    const ys = years.length ? years : [CURRENT_YEAR];
    const ms = months.length ? months : Array.from({ length: 12 }, (_, i) => i + 1);
    const ranges: { start: string; end: string }[] = [];
    ys.forEach((y) => {
      ms.forEach((m) => {
        const start = new Date(Date.UTC(y, m - 1, 1)).toISOString();
        const end = new Date(Date.UTC(y, m, 1)).toISOString();
        ranges.push({ start, end });
      });
    });
    return ranges;
  }, [periodYears, periodMonths, CURRENT_YEAR]);
  const periodKey = periodRanges ? `${periodYears.join(",")}|${periodMonths.join(",")}` : "all";
  const inRange = (iso: string | null | undefined) => {
    if (!iso) return false;
    if (!periodRanges) return true;
    const t = new Date(iso).getTime();
    return periodRanges.some((r) => t >= new Date(r.start).getTime() && t < new Date(r.end).getTime());
  };


  // 수강 중인 강좌 (진행 중)
  const { data: enrollments = [] } = useQuery({
    queryKey: ["dash-enrollments", user?.id, lang],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enrollments")
        .select("*, courses(id, title, instructor_id, difficulty_level, course_i18n(language_code, title), course_contents(language_code, title, is_published, order_index))")
        .eq("user_id", user!.id)
        .is("completed_at", null)
        .order("enrolled_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      if (lang === "ko") return data;
      return (data || []).map((e: any) => {
        if (!e.courses) return e;
        return { ...e, courses: localizeCourse(e.courses, lang) };
      });
    },
    enabled: !!user?.id,
  });


  // 각 강좌의 다음 차시 조회
  const courseIds = enrollments.map((e: any) => e.course_id);
  const { data: courseContents = [] } = useQuery({
    queryKey: ["dash-course-contents", courseIds, lang],
    queryFn: async () => {
      if (courseIds.length === 0) return [];
      const { data, error } = await supabase
        .from("course_contents")
        .select("id, course_id, title, order_index, language_code")
        .in("course_id", courseIds)
        .order("order_index", { ascending: true });
      if (error) throw error;
      // course_contents 행 자체가 언어별로 분리되어 있음 → title 을 그대로 사용
      return data || [];
    },
    enabled: courseIds.length > 0,
  });

  const { data: contentProgress = [] } = useQuery({
    queryKey: ["dash-content-progress", user?.id, courseIds],
    queryFn: async () => {
      if (courseIds.length === 0) return [];
      const contentIds = courseContents.map((c: any) => c.id);
      if (contentIds.length === 0) return [];
      const { data, error } = await supabase
        .from("content_progress")
        .select("content_id, completed, progress_percentage")
        .eq("user_id", user!.id)
        .in("content_id", contentIds);
      if (error) throw error;
      return data;
    },
    enabled: courseContents.length > 0 && !!user?.id,
  });

  const completedContentIds = new Set(contentProgress.filter((p: any) => p.completed).map((p: any) => p.content_id));

  const getDisplayedCourseProgress = (enrollment: any) => {
    if (enrollment.completed_at) return 100;
    const contentsForCourse = courseContents.filter((c: any) => c.course_id === enrollment.course_id);
    const computed = computeCourseProgress(contentsForCourse, contentProgress as any, !!enrollment.completed_at);
    return Math.max(Math.round(Number(enrollment.progress) || 0), computed.percentage);
  };

  const getNextContent = (courseId: string) => {
    const all = courseContents.filter((c: any) => c.course_id === courseId);
    // 현재 UI 언어의 차시를 우선 사용, 없으면 한국어(원본)로 폴백
    const inLang = all.filter((c: any) => (c.language_code || "ko") === lang);
    const pool = inLang.length > 0 ? inLang : all.filter((c: any) => (c.language_code || "ko") === "ko");
    return pool.find((c: any) => !completedContentIds.has(c.id));
  };

  // 통계 (기간 필터 적용: completed_at 기준)
  const { data: enrollmentStats } = useQuery({
    queryKey: ["dash-enrollment-stats", user?.id, periodKey],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enrollments")
        .select("progress, completed_at, completion_count")
        .eq("user_id", user!.id);
      if (error) throw error;
      const total = data.length;
      const filtered = periodRanges
        ? data.filter((e: any) => inRange(e.completed_at))
        : data;
      // 수강 완료 카운트: 복습 완료를 포함한 누적 횟수의 합. (기간 필터가 있으면 해당 기간에 완료된 강의만)
      const completed = filtered.reduce(
        (s, e: any) => s + (Number(e.completion_count) || (e.completed_at ? 1 : 0)),
        0,
      );
      const inProgress = Math.max(0, total - data.filter((e: any) => e.completed_at).length);
      const avgProgress = total > 0 ? Math.round(data.reduce((s, e: any) => s + (e.completed_at ? 100 : (Number(e.progress) || 0)), 0) / total) : 0;
      return { total, completed, inProgress, avgProgress };
    },
    enabled: !!user?.id,
  });

  // 뱃지 (누적 값이라 기간 필터 미적용)
  const { data: badgeCount = 0 } = useQuery({
    queryKey: ["dash-badge-count", user?.id],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("user_badges")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user!.id);
      if (error) throw error;
      return count || 0;
    },
    enabled: !!user?.id,
  });

  // 내가 작성한 강의 댓글 수 (기간 필터: created_at)
  const { data: myCommentCount = 0 } = useQuery({
    queryKey: ["dash-my-comment-count", user?.id, periodKey],
    queryFn: async () => {
      let q = supabase
        .from("course_comments")
        .select("created_at", { count: "exact" })
        .eq("user_id", user!.id)
        .eq("is_deleted", false);
      if (periodRanges && periodRanges.length) {
        const min = periodRanges.reduce((a, r) => (r.start < a ? r.start : a), periodRanges[0].start);
        const max = periodRanges.reduce((a, r) => (r.end > a ? r.end : a), periodRanges[0].end);
        q = q.gte("created_at", min).lt("created_at", max);
      }
      const { data, count, error } = await q;
      if (error) throw error;
      if (!periodRanges) return count || 0;
      return (data || []).filter((c: any) => inRange(c.created_at)).length;
    },
    enabled: !!user?.id,
  });

  // 게이미피케이션 (누적)
  const { data: gamification } = useQuery({
    queryKey: ["dash-gamification", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_gamification")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // 기간 내 획득 포인트 (point_history 기반)
  const { data: periodPoints = 0 } = useQuery({
    queryKey: ["dash-period-points", user?.id, periodKey],
    queryFn: async () => {
      let q = supabase.from("point_history").select("points, created_at").eq("user_id", user!.id);
      if (periodRanges && periodRanges.length) {
        const min = periodRanges.reduce((a, r) => (r.start < a ? r.start : a), periodRanges[0].start);
        const max = periodRanges.reduce((a, r) => (r.end > a ? r.end : a), periodRanges[0].end);
        q = q.gte("created_at", min).lt("created_at", max);
      }
      const { data, error } = await q;
      if (error) throw error;
      const rows = periodRanges ? (data || []).filter((r: any) => inRange(r.created_at)) : (data || []);
      return rows.reduce((s: number, r: any) => s + (Number(r.points) || 0), 0);
    },
    enabled: !!user?.id,
  });

  // 누적 학습시간 (분): course_learning_sessions, 세션당 30분 캡, 기간 필터 적용
  const { data: learningSessions = [] } = useQuery({
    queryKey: ["dash-learning-sessions", user?.id, periodKey],
    queryFn: async () => {
      let q = supabase
        .from("course_learning_sessions")
        .select("started_at, last_heartbeat_at")
        .eq("user_id", user!.id);
      if (periodRanges && periodRanges.length) {
        const min = periodRanges.reduce((a, r) => (r.start < a ? r.start : a), periodRanges[0].start);
        const max = periodRanges.reduce((a, r) => (r.end > a ? r.end : a), periodRanges[0].end);
        q = q.gte("started_at", min).lt("started_at", max);
      }
      const { data, error } = await q;
      if (error) throw error;
      return periodRanges ? (data || []).filter((s: any) => inRange(s.started_at)) : (data || []);
    },
    enabled: !!user?.id,
  });

  const learningMinutes = useMemo(() => {
    const SESSION_CAP_MIN = 30;
    let total = 0;
    (learningSessions as any[]).forEach((s) => {
      const start = new Date(s.started_at).getTime();
      const end = new Date(s.last_heartbeat_at).getTime();
      const min = Math.max(0, (end - start) / 60000);
      total += Math.min(min, SESSION_CAP_MIN);
    });
    return Math.round(total);
  }, [learningSessions]);

  // 학습일 (기간 필터 반영: 세션이 있는 서로 다른 날짜 수)
  const learningDays = useMemo(() => {
    const set = new Set<string>();
    (learningSessions as any[]).forEach((s) => {
      if (s.started_at) set.add(new Date(s.started_at).toISOString().slice(0, 10));
    });
    return set.size;
  }, [learningSessions]);



  // 필수 강의: 수강 여부와 관계없이 공개된 필수 강의 전체, 미완료 → 완료 순
  const { data: mandatoryCourses = [] } = useQuery({
    queryKey: ["dash-mandatory", user?.id, lang],
    queryFn: async () => {
      const { data: courses, error } = await supabase
        .from("courses")
        .select("id, title, deadline, is_mandatory, course_i18n(language_code, title), course_contents(language_code, title, is_published, order_index)")
        .eq("is_mandatory", true)
        .eq("status", "published")
        .order("deadline", { ascending: true });
      if (error) throw error;
      if (!courses || courses.length === 0) return [];
      const courseIds = courses.map((c) => c.id);

      const { data: myEnrollments, error: enrollError } = await supabase
        .from("enrollments")
        .select("id, course_id, progress, completed_at")
        .eq("user_id", user!.id)
        .in("course_id", courseIds);
      if (enrollError) throw enrollError;
      const enrolledMap = new Map((myEnrollments || []).map((e) => [e.course_id, e]));

      // 정책: 다국어 차시 중 하나라도 완료되면 강의 100% 완료.
      // enrollment.progress 가 stale 일 수 있으므로 content_progress 로 실측한다.
      const { data: contents } = await supabase
        .from("course_contents")
        .select("id, course_id")
        .in("course_id", courseIds);
      const contentIdToCourse = new Map((contents || []).map((c: any) => [c.id, c.course_id]));
      const allContentIds = (contents || []).map((c: any) => c.id);
      const completedCourses = new Set<string>();
      if (allContentIds.length > 0) {
        const { data: progress } = await supabase
          .from("content_progress")
          .select("content_id, completed")
          .eq("user_id", user!.id)
          .eq("completed", true)
          .in("content_id", allContentIds);
        (progress || []).forEach((p: any) => {
          const cid = contentIdToCourse.get(p.content_id);
          if (cid) completedCourses.add(cid);
        });
      }

      // 기존 동작 유지: 실제로는 완료됐는데 수강 기록이 미완료로 남은 경우 자동 동기화
      const toSync = [...completedCourses].filter((id) => {
        const e = enrolledMap.get(id) as any;
        return e && !e.completed_at && Number(e.progress) !== 100;
      });
      if (toSync.length > 0 && !growth.allowed) {
        await Promise.all(toSync.map((cid) => {
          const e = enrolledMap.get(cid) as any;
          return supabase.from("enrollments")
            .update({ progress: 100, completed_at: new Date().toISOString() })
            .eq("id", e.id);
        }));
      }

      return courses
        .map((c) => {
          const e = enrolledMap.get(c.id) as any;
          const completed = !!e && (!!e.completed_at || completedCourses.has(c.id));
          return {
            ...localizeCourse(c as any, lang),
            enrolled: !!e,
            completed,
            progress: completed ? 100 : Math.min(100, Math.max(0, Math.round(Number(e?.progress) || 0))),
            daysLeft: c.deadline ? Math.ceil((new Date(c.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null,
          };
        })
        .sort((a, b) => Number(a.completed) - Number(b.completed));
    },
    enabled: !!user?.id,
  });


  const fmtMinutes = learningMinutes >= 60 ? `${Math.floor(learningMinutes / 60)}h ${learningMinutes % 60}m` : `${learningMinutes}m`;
  // 학습 지표 9개: 숫자와 지표명만 보여 줍니다.
  const kpis = [
    { label: t("dashboard.coursesInProgress"), value: String(enrollmentStats?.inProgress || 0) },
    { label: t("dashboard.coursesCompleted"), value: String(enrollmentStats?.completed || 0) },
    { label: t("dashboard.learningTime"), value: fmtMinutes },
    { label: t("dashboard.badgesEarned"), value: String(badgeCount) },
    { label: t("dashboard.learningDays", { defaultValue: "누적 학습일" }), value: `${learningDays}${t("common.days")}` },
    { label: t("dashboard.level"), value: `Lv.${gamification?.level || 1}` },
    { label: t("dashboard.completionRate", { defaultValue: "이수율" }), value: `${enrollmentStats?.avgProgress || 0}%` },
    {
      label: periodRanges ? t("dashboard.periodPoints", { defaultValue: "기간 획득 포인트" }) : t("dashboard.totalPoints"),
      value: String(periodRanges ? periodPoints : (gamification?.total_points || 0)),
    },
    { label: t("dashboard.myComments", "내 댓글 수"), value: String(myCommentCount) },
  ];

  // 이어서 학습하기: 진행 중 강의 1개만 (학습을 시작한 강의 우선)
  const current: any = enrollments.find((e: any) => getDisplayedCourseProgress(e) > 0) ?? enrollments[0];
  const currentNext = current ? getNextContent(current.course_id) : undefined;
  const currentProgress = current ? getDisplayedCourseProgress(current) : 0;
  const MANDATORY_VISIBLE = 3;
  const shownMandatory = showAllMandatory ? mandatoryCourses : mandatoryCourses.slice(0, MANDATORY_VISIBLE);

  return (
    <>
      <div className={growth.allowed ? "growth-ui space-y-6" : "space-y-6"}>
        {/* Header */}
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-foreground flex items-center gap-2">
            <BarChart3 className="h-5 w-5 sm:h-6 sm:w-6 text-primary" aria-hidden="true" />
            {t("dashboard.learningDashboard")}
          </h1>
          {!growth.allowed && <p className="text-xs sm:text-sm text-muted-foreground mt-1">{t("dashboard.hello")}</p>}
        </div>

        {growth.allowed && <GrowthHome embedded />}
        {growth.allowed && <HomeTasks />}

        {/* 이어서 학습하기 */}
        <section className="stat-card !p-5 sm:!p-6 space-y-4" aria-label={t("dashboard.continueLearning", "이어서 학습하기")}>
          <h2 className="text-base font-semibold text-foreground">{t("dashboard.continueLearning", "이어서 학습하기")}</h2>
          {!current ? (
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">{t("dashboard.noCourses")}</p>
              <Button asChild size="sm" variant="outline" className="rounded-full">
                <Link to="/catalog">{t("dashboard.goCatalog", "강의 탐색으로 이동")}</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-3" role="article" aria-label={current.courses?.title}>
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-semibold text-foreground sm:text-base">{current.courses?.title}</h3>
                  {currentNext && (
                    <p className="mt-1 truncate text-xs text-muted-foreground">{t("dashboard.nextLesson", { title: currentNext.title })}</p>
                  )}
                </div>
                <Button
                  size="sm"
                  className="w-full shrink-0 gap-1.5 rounded-full sm:w-auto"
                  onClick={() =>
                    navigate(
                      currentNext
                        ? `/student/courses/${current.course_id}/content/${currentNext.id}?view=learn`
                        : `/student/courses/${current.course_id}?view=learn`,
                    )
                  }
                  aria-label={`${current.courses?.title} - ${t("common.continue")}`}
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" /> {t("common.continue")}
                </Button>
              </div>
              <div className="flex items-center gap-3">
                <Progress value={currentProgress} className="h-2 flex-1" aria-label={`${t("dashboard.progressRate")}: ${currentProgress}%`} />
                <span className="shrink-0 text-xs font-semibold text-foreground">{currentProgress}%</span>
              </div>
            </div>
          )}
        </section>

        {/* 필수 강의: 미완료 → 완료 순, 3개까지 보이고 나머지는 접어 둡니다 */}
        {mandatoryCourses.length > 0 && (
          <section className="stat-card !p-5 sm:!p-6 space-y-3" aria-label={t("mandatory.sectionTitle", "필수 강의")}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-semibold text-foreground">{t("mandatory.sectionTitle", "필수 강의")}</h2>
              <span className="text-xs text-muted-foreground">
                {mandatoryCourses.filter((m: any) => m.completed).length}/{mandatoryCourses.length}
              </span>
            </div>
            <ul className="min-w-0">
              {shownMandatory.map((mc: any) => {
                const isOverdue = !mc.completed && mc.daysLeft !== null && mc.daysLeft < 0;
                const dueLabel = mc.completed || mc.daysLeft === null
                  ? ""
                  : isOverdue ? t("mandatory.overdue") : mc.daysLeft === 0 ? t("mandatory.today") : t("mandatory.daysLeft", { days: mc.daysLeft });
                return (
                  <li key={mc.id} className="border-b-2 border-border/80 last:border-b-0">
                    <Link
                      to={mc.enrolled ? `/student/courses/${mc.id}?view=learn` : `/student/courses/${mc.id}`}
                      className="flex min-w-0 items-center gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-sm font-medium ${mc.completed ? "text-muted-foreground" : "text-foreground"}`}>{mc.title}</p>
                        <p className={`mt-0.5 text-xs ${isOverdue ? "text-destructive" : "text-muted-foreground"}`}>
                          {mc.completed
                            ? t("mandatory.completed", "완료")
                            : [`${t("mandatory.notCompleted", "미완료")} · ${mc.progress}%`, dueLabel].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
            {mandatoryCourses.length > MANDATORY_VISIBLE && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full text-xs text-muted-foreground"
                aria-expanded={showAllMandatory}
                onClick={() => setShowAllMandatory((v) => !v)}
              >
                {showAllMandatory
                  ? t("mandatory.showLess", "접기")
                  : `${t("mandatory.showMore", "더 보기")} (${mandatoryCourses.length - MANDATORY_VISIBLE})`}
              </Button>
            )}
          </section>
        )}

        {/* 학습 지표: 카드 1개, 3×3 */}
        <section className="stat-card !p-5 sm:!p-6 space-y-4" aria-label={t("dashboard.myStats", "나의 학습 현황")}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-foreground">{t("dashboard.myStats", "나의 학습 현황")}</h2>
            <Link
              to="/dashboard/achievements"
              className="flex shrink-0 items-center gap-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t("nav.achievements")}
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <MultiSelectPopover
              label={t("dashboard.filter.year", { defaultValue: "년도" })}
              placeholder={t("dashboard.filter.selectYear", { defaultValue: "년도 선택" })}
              options={YEAR_OPTIONS}
              selected={periodYears}
              onChange={setPeriodYears}
              width="w-[180px]"
            />
            <MultiSelectPopover
              label={t("dashboard.filter.month", { defaultValue: "월" })}
              placeholder={t("dashboard.filter.selectMonth", { defaultValue: "월 선택" })}
              options={MONTH_OPTIONS}
              selected={periodMonths}
              onChange={setPeriodMonths}
              width="w-[180px]"
            />
            {(periodYears.length > 0 || periodMonths.length > 0) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => { setPeriodYears([]); setPeriodMonths([]); }}
                className="h-9 gap-1 text-xs text-muted-foreground hover:text-destructive"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                {t("dashboard.filter.clear", { defaultValue: "초기화" })}
              </Button>
            )}
          </div>

          <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border">
            {kpis.map((kpi) => (
              <div key={kpi.label} className="min-w-0 bg-card px-2 py-3 text-center sm:py-4">
                <dd className="truncate text-lg font-semibold leading-tight text-foreground sm:text-xl">{kpi.value}</dd>
                <dt className="mt-1 break-keep text-[11px] leading-tight text-muted-foreground sm:text-xs">{kpi.label}</dt>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
};

export default StudentDashboard;
