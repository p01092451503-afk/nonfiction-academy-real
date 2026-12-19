import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Globe2, Building2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { groupRegion, topBranches, watchBranches, type RegionLearnerRow, type RegionStat } from "./regionStatus";

const COUNTRY_NAMES: Record<string, { ko: string; en: string }> = {
  KR: { ko: "한국", en: "Korea" },
  JP: { ko: "일본", en: "Japan" },
  HK: { ko: "홍콩", en: "Hong Kong" },
  US: { ko: "미국", en: "United States" },
  CN: { ko: "중국", en: "China" },
  TW: { ko: "대만", en: "Taiwan" },
};

/** ③ 국가별 현황 ④ 지점 현황. 기간(년·월) 조건만 받습니다. */
export const DashboardRegionStatus = ({ years, months }: { years: number[]; months: number[] }) => {
  const { t, i18n } = useTranslation();
  const isKo = !i18n.language || i18n.language.startsWith("ko");
  const [params, setParams] = useSearchParams();
  const tab = params.get("branches") === "watch" ? "watch" : "top";

  const { data: rows = [], isLoading, isError } = useQuery({
    queryKey: ["dashboard-region-status", years, months],
    queryFn: async () => {
      // 권한 검사가 있는 기존 학습자 상세 조회를 기간 조건만으로 다시 불러 집계합니다.
      const { data, error } = await supabase.rpc("dashboard_learner_details", {
        p_filters: { years, months, countries: [], branch_ids: [] } as any,
        p_leader_id: null,
        p_sort_by: "completed_courses",
        p_limit: 100000,
      });
      if (error) throw error;
      return (data ?? []) as unknown as RegionLearnerRow[];
    },
    staleTime: 60_000,
  });

  const countries = useMemo(() => groupRegion(rows, "country").sort((a, b) => b.learners - a.learners), [rows]);
  const branches = useMemo(() => groupRegion(rows, "branch"), [rows]);
  const list = tab === "top" ? topBranches(branches) : watchBranches(branches);
  const countryName = (code: string) => {
    if (!code) return t("dashboard.region.unassigned", "미지정");
    const n = COUNTRY_NAMES[code];
    return n ? (isKo ? n.ko : n.en) : code;
  };
  const state = isLoading ? t("common.loading") : isError ? t("common.error") : null;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="stat-card !p-5 min-w-0 space-y-4" aria-label={t("dashboard.region.countryTitle", "국가별 현황")}>
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Globe2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            {t("dashboard.region.countryTitle", "국가별 현황")}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">{t("dashboard.region.periodOnly", "기간 조건만 적용됩니다")}</p>
        </div>
        {state ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{state}</p>
        ) : countries.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{t("common.noData")}</p>
        ) : (
          <ul className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            {countries.map((c) => (
              <li key={c.key || "none"} className="min-w-0 rounded-xl border border-border p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-foreground">{countryName(c.key)}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {t("dashboard.region.learners", "학습자")} {c.learners}{t("common.people")}
                  </span>
                </div>
                <dl className="mt-3 space-y-1.5 text-xs">
                  {[
                    [t("dashboard.region.avgProgress", "평균 진행률"), `${c.avgProgress}%`],
                    [t("dashboard.region.avgCompleted", "평균 완료 강의"), String(c.avgCompleted)],
                    [t("dashboard.region.avgMinutes", "평균 학습 시간(분)"), c.avgMinutes.toLocaleString()],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-2">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="font-medium tabular-nums text-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="stat-card !p-5 min-w-0 space-y-4" aria-label={t("dashboard.region.branchTitle", "지점 현황")}>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Building2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              {t("dashboard.region.branchTitle", "지점 현황")}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">{t("dashboard.region.periodOnly", "기간 조건만 적용됩니다")}</p>
          </div>
          <Tabs
            value={tab}
            onValueChange={(v) =>
              setParams((prev) => {
                const next = new URLSearchParams(prev);
                if (v === "watch") next.set("branches", "watch");
                else next.delete("branches");
                return next;
              }, { replace: true })
            }
          >
            <TabsList>
              <TabsTrigger value="top" className="text-xs">{t("dashboard.region.top", "우수 지점 TOP5")}</TabsTrigger>
              <TabsTrigger value="watch" className="text-xs">{t("dashboard.region.watch", "주의 필요 지점")}</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        {state ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{state}</p>
        ) : list.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{t("common.noData")}</p>
        ) : (
          <ol className="min-w-0">
            {list.map((b: RegionStat, i) => (
              <li key={b.key} className="flex min-w-0 items-center gap-3 border-b-2 border-border/80 py-3 last:border-b-0">
                <span className="w-5 shrink-0 text-center text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{b.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {countryName(b.country)} · {t("dashboard.region.learners", "학습자")} {b.learners}{t("common.people")}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold tabular-nums text-foreground">{b.avgProgress}%</p>
                  <p className="text-[11px] text-muted-foreground">{t("dashboard.region.avgProgress", "평균 진행률")}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
};

export default DashboardRegionStatus;
