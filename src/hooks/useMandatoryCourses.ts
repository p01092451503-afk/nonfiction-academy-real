import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { localizeCourse } from "@/lib/i18nCourse";
import type { SupportedLang } from "@/lib/i18nLang";
import { mandatoryState, sortMandatory, type MandatoryState } from "@/lib/mandatoryCourses";

export interface MandatoryCourse {
  id: string;
  title: string;
  deadline: string | null;
  daysLeft: number | null;
  state: MandatoryState;
  progress: number;
}

/** 내게 수강 승인된 필수 과정. syncStale 이면 차시를 마쳤는데 미완료로 남은 수강 기록을 맞춥니다(학습 홈의 기존 동작). */
export function useMandatoryCourses(userId: string | undefined, lang: SupportedLang, { syncStale = false } = {}) {
  return useQuery({
    queryKey: ["mandatory-courses", userId, lang, syncStale],
    enabled: !!userId,
    queryFn: async (): Promise<MandatoryCourse[]> => {
      const { data, error } = await supabase
        .from("enrollments")
        .select("id, course_id, progress, completed_at, courses!inner(id, title, deadline, is_mandatory, status, course_i18n(language_code, title), course_contents(id, language_code, title, is_published, order_index))")
        .eq("user_id", userId!)
        .eq("status", "approved")
        .eq("courses.is_mandatory", true)
        .eq("courses.status", "published");
      if (error) throw error;
      const rows = (data ?? []) as any[];
      const courseByContent = new Map<string, string>();
      rows.forEach((row) => (row.courses?.course_contents ?? []).forEach((c: any) => courseByContent.set(c.id, row.course_id)));
      const completed = new Set<string>();
      const started = new Set<string>();
      if (courseByContent.size) {
        const { data: progress, error: progressError } = await supabase
          .from("content_progress")
          .select("content_id, completed, progress_percentage")
          .eq("user_id", userId!)
          .in("content_id", [...courseByContent.keys()]);
        if (progressError) throw progressError;
        (progress ?? []).forEach((p: any) => {
          const course = courseByContent.get(p.content_id);
          if (!course) return;
          if (p.completed) completed.add(course);
          if (p.completed || Number(p.progress_percentage) > 0) started.add(course);
        });
      }

      if (syncStale) {
        const stale = rows.filter((row) => completed.has(row.course_id) && !row.completed_at && Number(row.progress) !== 100);
        await Promise.all(stale.map((row) => supabase.from("enrollments")
          .update({ progress: 100, completed_at: new Date().toISOString() })
          .eq("id", row.id)));
      }

      return sortMandatory(rows.map((row) => {
        const course = localizeCourse(row.courses, lang) as any;
        const state = mandatoryState({ completedAt: row.completed_at, contentCompleted: completed.has(row.course_id), progress: Number(row.progress) || 0, contentStarted: started.has(row.course_id) });
        return {
          id: row.course_id as string,
          title: course.title as string,
          deadline: (row.courses.deadline as string | null) ?? null,
          daysLeft: row.courses.deadline ? Math.ceil((new Date(row.courses.deadline).getTime() - Date.now()) / 86_400_000) : null,
          state,
          progress: state === "completed" ? 100 : Math.min(100, Math.max(0, Math.round(Number(row.progress) || 0))),
        };
      }));
    },
  });
}
