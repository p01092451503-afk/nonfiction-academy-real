import { useQuery } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, Clock, MessageCircle, Trophy, CalendarDays } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import StatCard from "@/components/ui/stat-card";
import type { DashboardFilters } from "./DashboardFilterBar";

interface DashboardMetricCardsProps {
  filters: DashboardFilters;
  leaderId?: string;
  /** 이러닝 대시보드용: 휴대전화 3×2, 컴퓨터 6개 한 줄 */
  compact?: boolean;
}

export const DashboardMetricCards = ({ filters, leaderId, compact }: DashboardMetricCardsProps) => {
  const { t } = useTranslation();

  const { data: metrics, isLoading } = useQuery({
    queryKey: ["dashboard-metrics", filters, leaderId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("dashboard_metrics", {
        p_filters: filters as any,
        p_leader_id: leaderId || null,
      });
      if (error) throw error;
      return data as {
        user_count: number;
        avg_completed_courses: number;
        avg_completion_rate: number;
        avg_learning_minutes: number;
        avg_comment_count: number;
        avg_points_earned: number;
        avg_learning_days: number;
      };
    },
    staleTime: 60_000,
  });

  const items = [
    {
      key: "completedCourses",
      label: t("dashboard.metric.completedCourses", { defaultValue: "평균 수강 완료 강의 수" }),
      value: Number(metrics?.avg_completed_courses ?? 0).toFixed(1),
      unit: t("common.count"),
      icon: CheckCircle2,
      tone: "success" as const,
    },
    {
      key: "completionRate",
      label: t("dashboard.metric.completionRate", { defaultValue: "평균 이수율" }),
      value: Number(metrics?.avg_completion_rate ?? 0).toFixed(1),
      unit: t("common.percent"),
      icon: BookOpen,
      tone: "primary" as const,
    },
    {
      key: "learningMinutes",
      label: t("dashboard.metric.learningMinutes", { defaultValue: "평균 학습 시간" }),
      value: Number(metrics?.avg_learning_minutes ?? 0).toFixed(0),
      unit: t("common.minutes"),
      icon: Clock,
      tone: "info" as const,
    },
    {
      key: "commentCount",
      label: t("dashboard.metric.commentCount", { defaultValue: "평균 댓글 수" }),
      value: Number(metrics?.avg_comment_count ?? 0).toFixed(1),
      unit: t("common.count"),
      icon: MessageCircle,
      tone: "warning" as const,
    },
    {
      key: "pointsEarned",
      label: t("dashboard.metric.pointsEarned", { defaultValue: "평균 포인트" }),
      value: Number(metrics?.avg_points_earned ?? 0).toFixed(0),
      unit: t("common.points"),
      icon: Trophy,
      tone: "neutral" as const,
    },
    {
      key: "learningDays",
      label: t("dashboard.metric.learningDays", { defaultValue: "평균 누적 학습일" }),
      value: Number(metrics?.avg_learning_days ?? 0).toFixed(1),
      unit: t("common.days"),
      icon: CalendarDays,
      tone: "success" as const,
    },
  ];

  if (compact) {
    return (
      <section className="stat-card !p-4 sm:!p-5 space-y-3" aria-label={t("dashboard.metric.title", { defaultValue: "학습자 평균 현황" })}>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-base font-semibold text-foreground">{t("dashboard.metric.title", { defaultValue: "학습자 평균 현황" })}</h3>
          {!isLoading && (
            <span className="text-xs text-muted-foreground">
              {t("dashboard.metric.userCountHint", { defaultValue: "{{count}}명 기준", count: metrics?.user_count ?? 0 })}
            </span>
          )}
        </div>
        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-6">
          {items.map((item) => (
            <div key={item.key} className="min-w-0 bg-card px-2 py-3 text-center sm:py-4">
              <dd className="truncate text-lg font-semibold leading-tight text-foreground sm:text-xl">
                {isLoading ? "-" : item.value}
                <span className="ml-0.5 text-xs font-normal text-muted-foreground">{item.unit}</span>
              </dd>
              <dt className="mt-1 break-keep text-[11px] leading-tight text-muted-foreground sm:text-xs">{item.label}</dt>
            </div>
          ))}
        </dl>
      </section>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {items.map((item) => (
        <StatCard
          key={item.key}
          label={item.label}
          value={isLoading ? "-" : item.value}
          unit={item.unit}
          icon={item.icon}
          tone={item.tone}
          hint={
            isLoading
              ? undefined
              : t("dashboard.metric.userCountHint", {
                  defaultValue: "{{count}}명 기준",
                  count: metrics?.user_count ?? 0,
                })
          }
        />
      ))}
    </div>
  );
};

export default DashboardMetricCards;
