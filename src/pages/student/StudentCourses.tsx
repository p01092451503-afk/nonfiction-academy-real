import { Search, BookOpen, Info, RefreshCw, Clock, Star, ChevronRight, Layers } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useUser } from "@/contexts/UserContext";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguageSwitching } from "@/hooks/useLanguageSwitching";
import { normalizeLang } from "@/lib/i18nLang";
import { localizeCourse } from "@/lib/i18nCourse";
import { computeCourseProgress } from "@/lib/courseCompletion";
import CourseThumbnail from "@/components/CourseThumbnail";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMyGrowthAccess } from "@/features/mygrowth/useMyGrowthAccess";
import GrowthList from "@/features/mygrowth/screens/Lists";
import { growthText } from "@/features/mygrowth/localization";

const StudentCourses = () => {
  const growth = useMyGrowthAccess();
  const [learningParams, setLearningParams] = useSearchParams();
  const learningTab = learningParams.get("tab") ?? "all";
  const setLearningTab = (tab: string) => setLearningParams(p => { p.set("tab", tab); return p; });
  const { user } = useUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const { t, i18n } = useTranslation();
  const lang = normalizeLang(i18n.language);
  const isLangSwitching = useLanguageSwitching();

  const { data: enrollments = [], isLoading, isFetching } = useQuery({
    queryKey: ["my-enrollments", user?.id, lang],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enrollments")
        .select("*, courses(*, course_i18n(language_code, title, description), course_contents(language_code, title, is_published, order_index))")
        .eq("user_id", user!.id)
        .order("enrolled_at", { ascending: false });
      if (error) throw error;
      if (lang === "ko") return data;
      return (data || []).map((e: any) => {
        if (!e.courses) return e;
        return {
          ...e,
          courses: localizeCourse(e.courses, lang),
        };
      });
    },
    enabled: !!user?.id,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["categories", lang],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("id, name, name_en, slug");
      if (error) throw error;
      if (lang === "ko") return data;
      return (data || []).map((c: any) => ({ ...c, name: c.name_en || c.name }));
    },
  });

  const courseIds = enrollments.map((e: any) => e.course_id).filter(Boolean);
  const { data: progressRows = [] } = useQuery({
    queryKey: ["my-enrollments-progress-rows", user?.id, courseIds],
    queryFn: async () => {
      if (!user?.id || courseIds.length === 0) return [];
      const { data: contents, error: contentsError } = await supabase
        .from("course_contents")
        .select("id, course_id")
        .in("course_id", courseIds)
        .eq("is_published", true);
      if (contentsError) throw contentsError;
      const contentIds = (contents || []).map((c: any) => c.id);
      if (contentIds.length === 0) return [];
      const { data: progress, error: progressError } = await supabase
        .from("content_progress")
        .select("content_id, completed, progress_percentage")
        .eq("user_id", user.id)
        .in("content_id", contentIds);
      if (progressError) throw progressError;
      const courseIdByContentId = new Map((contents || []).map((c: any) => [c.id, c.course_id]));
      return (progress || []).map((p: any) => ({ ...p, course_id: courseIdByContentId.get(p.content_id) }));
    },
    enabled: !!user?.id && courseIds.length > 0,
  });

  // 사용자가 배정받은 트랙 + 단계 + 강의 매핑 → 강의별 "어느 트랙의 어느 단계"인지 표시
  const { data: courseTrackMap = new Map() } = useQuery({
    queryKey: ["my-course-track-map", user?.id, lang],
    queryFn: async () => {
      const { data: te } = await supabase
        .from("track_enrollments")
          .select("track_id, learning_tracks(id, title)")
        .eq("user_id", user!.id);
      const trackIds = (te || []).map((r: any) => r.track_id);
      if (trackIds.length === 0) return new Map();

      const [{ data: stages }, { data: stageCourses }, { data: tracksI18n }, { data: stagesI18n }] = await Promise.all([
        supabase.from("track_stages").select("id, track_id, name, order_index").in("track_id", trackIds).order("order_index"),
        supabase.from("track_stage_courses").select("stage_id, course_id, order_index"),
        supabase.from("learning_tracks_i18n").select("track_id, language_code, title").in("track_id", trackIds),
        supabase.from("track_stages_i18n").select("stage_id, language_code, name, source_name"),
      ]);

      const trackById = new Map((te || []).map((r: any) => [r.track_id, r.learning_tracks]));
      const stageById = new Map((stages || []).map((s: any) => [s.id, s]));
      const stageIdxByTrack = new Map<string, Map<string, number>>();
      (stages || []).forEach((s: any) => {
        if (!stageIdxByTrack.has(s.track_id)) stageIdxByTrack.set(s.track_id, new Map());
        stageIdxByTrack.get(s.track_id)!.set(s.id, s.order_index);
      });

      const trackTitle = (trackId: string) => {
        const tr = (tracksI18n || []).find((r: any) => r.track_id === trackId && r.language_code === lang);
        const base = trackById.get(trackId);
        return tr?.title || base?.title || "";
      };
      const stageName = (stage: any) => {
        if (!stage) return "";
        const tr = (stagesI18n || []).find((r: any) => r.stage_id === stage.id && r.language_code === lang);
        return (tr?.source_name === stage.name ? tr?.name : "") || stage.name || "";
      };

      const map = new Map<string, Array<{ trackId: string; trackTitle: string; stageIdx: number; stageName: string }>>();
      (stageCourses || []).forEach((sc: any) => {
        const stage = stageById.get(sc.stage_id);
        if (!stage) return;
        const arr = map.get(sc.course_id) || [];
        arr.push({
          trackId: stage.track_id,
          trackTitle: trackTitle(stage.track_id),
          stageIdx: (stage.order_index ?? 0) + 1,
          stageName: stageName(stage),
        });
        map.set(sc.course_id, arr);
      });
      return map;
    },
    enabled: !!user?.id,
  });

  const syncProgressMutation = useMutation({
    mutationFn: async () => {
      for (const enrollment of enrollments) {
        const courseId = (enrollment as any).course_id;
        const { data: contents } = await supabase.from("course_contents").select("id").eq("course_id", courseId).eq("is_published", true);
        if (!contents || contents.length === 0) continue;
        const { data: progress } = await supabase.from("content_progress").select("content_id, completed").eq("user_id", user!.id).in("content_id", contents.map(c => c.id));
        const anyCompleted = (progress || []).some(p => p.completed);
        if (!anyCompleted) {
          await supabase.from("enrollments").update({ progress: 0 }).eq("id", enrollment.id);
          continue;
        }
        // 차시 완료 → 진행률 100%. 수료(completed_at)는 평가 통과 시점에만 부여.
        // 강의에 게시된 평가가 있고 미통과면 completed_at 은 건드리지 않는다.
        const { data: assessments } = await supabase
          .from("assessments").select("id").eq("course_id", courseId).eq("is_published", true);
        const hasAssessment = (assessments?.length ?? 0) > 0;
        let eligible = !hasAssessment;
        if (hasAssessment) {
          const { data: passed } = await supabase
            .from("assessment_attempts")
            .select("id")
            .eq("user_id", user!.id)
            .in("assessment_id", (assessments || []).map((a: any) => a.id))
            .eq("passed", true)
            .limit(1);
          eligible = (passed?.length ?? 0) > 0;
        }
        const payload: any = { progress: 100 };
        if (eligible && !(enrollment as any).completed_at) {
          payload.completed_at = new Date().toISOString();
        }
        await supabase.from("enrollments").update(payload).eq("id", enrollment.id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-enrollments"] });
      toast({ title: t("course.syncComplete"), description: t("course.syncCompleteDesc") });
    },
    onError: (e: any) => toast({ title: t("common.error"), description: e.message, variant: "destructive" }),
  });

  const categoryMap = new Map(categories.map((c: any) => [c.id, c]));
  const getDisplayedCourseProgress = (enrollment: any) => {
    if (enrollment.completed_at) return 100;
    const contents = (enrollment.courses?.course_contents || []).filter((c: any) => c.is_published !== false);
    const progress = (progressRows as any[]).filter((p: any) => p.course_id === enrollment.course_id);
    const computed = computeCourseProgress(contents, progress as any, !!enrollment.completed_at);
    return Math.max(Math.round(Number(enrollment.progress) || 0), computed.percentage);
  };
  // 비공개(초안/보관) 처리된 강의는 진행중 목록에서 자동 제외 (완료된 강의는 이력 유지)
  const isCoursePublished = (c: any) => !c || (c.status ?? "published") === "published";
  const filtered = enrollments.filter((e: any) => e.courses?.title?.toLowerCase().includes(search.toLowerCase()));
  const inProgress = filtered.filter((e: any) => !e.completed_at && isCoursePublished(e.courses));
  const completed = filtered.filter((e: any) => !!e.completed_at);


  const renderEmpty = (isCompleted = false) => (
    <div className="flex flex-col items-center justify-center py-12 space-y-3">
      <div className="h-14 w-14 rounded-full bg-accent flex items-center justify-center" aria-hidden="true">
        <BookOpen className="h-6 w-6 text-muted-foreground" />
      </div>
      <p className="text-sm text-muted-foreground">
        {isCompleted ? t("course.noCompletedCourses") : t("course.noInProgressCourses")}
      </p>
    </div>
  );

  const renderListItem = (enrollment: any, isCompleted = false, index = 0) => {
    const course = enrollment.courses;
    if (!course) return null;
    const cat = categoryMap.get(course.category_id);
    const progress = isCompleted ? 100 : getDisplayedCourseProgress(enrollment);
    const trackInfos: Array<{ trackId: string; trackTitle: string; stageIdx: number; stageName: string }> =
      (courseTrackMap as Map<string, any[]>).get(course.id) || [];

    return (
      <Link
        key={enrollment.id}
        to={`/student/courses/${course.id}?view=learn`}
        className={`group flex items-center gap-4 p-4 hover:shadow-md transition-all border-b-2 border-border/80 last:border-b-0`}
      >
        <CourseThumbnail
          src={course.thumbnail_url}
          alt={course.title}
          className="max-h-20 max-w-[3.5rem] shrink-0 rounded-lg"
          fallbackClassName="h-14 w-14 shrink-0 rounded-lg"
          iconClassName="h-6 w-6"
        />

        {/* Info */}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-foreground truncate">{course.title}</h3>
            {course.is_mandatory && <Badge variant="destructive" className="text-[10px] h-5">{t("common.required")}</Badge>}
            {cat && <span className="text-[10px] text-muted-foreground bg-secondary px-2 py-0.5 rounded-md">{cat.name}</span>}
            {trackInfos.map((ti) => (
              <button
                key={`${ti.trackId}-${ti.stageIdx}`}
                type="button"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate("/student/tracks"); }}
                className="inline-flex items-center gap-1 text-[10px] text-foreground bg-accent hover:bg-accent/70 transition-colors px-2 py-0.5 rounded-md whitespace-nowrap"
                title={`${ti.trackTitle} · ${t("track.stage", "단계")} ${ti.stageIdx} ${ti.stageName}`}
              >
                <Layers className="h-2.5 w-2.5" aria-hidden="true" />
                {ti.trackTitle} · {t("track.stage", "단계")} {ti.stageIdx}
              </button>
            ))}
          </div>
          {!isCompleted && (
            <div className="flex items-center gap-3">
              <Progress value={progress} className="flex-1 h-1.5" aria-label={`${t("dashboard.progressRate")}: ${Math.round(progress)}%`} />
              <span className="text-xs font-medium text-muted-foreground">{Math.round(progress)}%</span>
            </div>
          )}
          {isCompleted && (
            <div className="flex items-center gap-1.5">
              <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" aria-hidden="true" />
              <span className="text-xs font-medium text-green-600 dark:text-green-400">{t("course.completionLabel")}</span>
            </div>
          )}
        </div>


        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 group-hover:text-foreground transition-colors" aria-hidden="true" />
      </Link>
    );
  };

  if (growth.allowed) return <GrowthList kind="learning" />;

  return (
    <>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2"><BookOpen className="h-6 w-6" aria-hidden="true" />{growth.allowed ? growthText('내 학습') : t("course.myCourseRoom")}</h1>
        </div>

        {growth.allowed && <Tabs value={learningTab} onValueChange={setLearningTab}><TabsList className="grid w-full grid-cols-3 sm:w-96"><TabsTrigger value="all">전체</TabsTrigger><TabsTrigger value="online">온라인 강의</TabsTrigger><TabsTrigger value="offline">오프라인 교육</TabsTrigger></TabsList></Tabs>}
        <div hidden={growth.allowed && learningTab === 'offline'} className="space-y-6 min-w-0">
        <div className="bg-secondary/30 rounded-xl p-4 space-y-1.5">
          <div className="flex items-start gap-2">
            <Info className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" aria-hidden="true" />
            <div className="space-y-1 text-sm text-muted-foreground" role="note">
              <p>{t("course.courseInfoGuide")}</p>
              <p>{t("course.courseInfoGuide2")}</p>
            </div>
          </div>
        </div>

        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="course-search" className="sr-only">{t("course.searchCourse")}</label>
          <Input id="course-search" placeholder={t("course.searchCourse")} value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-10 rounded-xl border-border" />
        </div>

        {isLoading || isLangSwitching || isFetching ? (
          <div className="space-y-8" role="status" aria-live="polite" aria-label={t("common.loading", "로딩 중")}>
            {Array.from({ length: 2 }).map((_, section) => (
              <section key={section} className="space-y-3">
                <Skeleton className="h-5 w-32" />
                <div className="rounded-2xl overflow-hidden border border-border">
                  {Array.from({ length: 3 }).map((__, row) => (
                    <div key={row} className="flex items-center gap-4 p-4 border-b-2 border-border/80 last:border-b-0">
                      <Skeleton className="h-14 w-14 rounded-lg shrink-0" />
                      <div className="flex-1 min-w-0 space-y-2">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="h-2 w-full" />
                      </div>
                      <Skeleton className="h-4 w-10 shrink-0" />
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 min-w-0">
            {/* 수강중인 강의 */}
            <section className="space-y-3 min-w-0">
              <h2 className="text-base font-semibold text-foreground">
                {t("course.inProgressCourses")} ({inProgress.length})
              </h2>
              {inProgress.length === 0 ? renderEmpty() : (
                <div className="rounded-2xl overflow-hidden border border-border">
                  {inProgress.map((e: any, i: number) => renderListItem(e, false, i))}
                </div>
              )}
            </section>

            {/* 수강종료 강의 */}
            <section className="space-y-3 min-w-0">
              <h2 className="text-base font-semibold text-foreground">
                {t("course.completedCourses")} ({completed.length})
              </h2>
              {completed.length === 0 ? renderEmpty(true) : (
                <div className="rounded-2xl overflow-hidden border border-border">
                  {completed.map((e: any, i: number) => renderListItem(e, true, i))}
                </div>
              )}
            </section>
          </div>
        )}
        </div>

      </div>
    </>
  );
};

export default StudentCourses;
