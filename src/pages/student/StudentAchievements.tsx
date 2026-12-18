import { Award, Flame, Star, Target, TrendingUp, Zap, Crown, Medal, BookOpen } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useUser } from "@/contexts/UserContext";
import { useTranslation } from "react-i18next";

const badgeIcons: Record<string, React.ElementType> = {
  star: Star, flame: Flame, target: Target, award: Award, zap: Zap,
  crown: Crown, medal: Medal, book: BookOpen, trending: TrendingUp,
};

const PLACEHOLDER_BADGES: { id: string; icon: string; key: string }[] = [
  { id: "ph-first-course", icon: "star", key: "firstCourse" },
  { id: "ph-streak-3", icon: "flame", key: "streak3" },
  { id: "ph-streak-7", icon: "flame", key: "streak7" },
  { id: "ph-perfect-quiz", icon: "target", key: "perfectQuiz" },
  { id: "ph-five-courses", icon: "book", key: "fiveCourses" },
  { id: "ph-ten-courses", icon: "award", key: "tenCourses" },
  { id: "ph-level-5", icon: "zap", key: "level5" },
  { id: "ph-level-10", icon: "crown", key: "level10" },
  { id: "ph-top-ranker", icon: "trending", key: "topRanker" },
];

const StudentAchievements = () => {
  const { user } = useUser();
  const { t, i18n } = useTranslation();

  const { data: gamification } = useQuery({
    queryKey: ["my-gamification", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_gamification").select("*").eq("user_id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  const { data: myBadges = [] } = useQuery({
    queryKey: ["my-badges", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_badges").select("*, badges(*)").eq("user_id", user!.id);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  const { data: allBadges = [] } = useQuery({
    queryKey: ["all-badges"],
    queryFn: async () => {
      const { data, error } = await supabase.from("badges").select("*");
      if (error) throw error;
      return data;
    },
  });

  const { data: leaderboard = [] } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_leaderboard", { _limit: 10 });
      if (error) throw error;
      return data;
    },
  });

  const { data: leaderProfiles = [] } = useQuery({
    queryKey: ["leader-profiles", leaderboard.map((l: any) => l.user_id)],
    queryFn: async () => {
      const ids = leaderboard.map((l: any) => l.user_id);
      if (ids.length === 0) return [];
      const { data, error } = await supabase.from("profiles").select("user_id, full_name").in("user_id", ids);
      if (error) throw error;
      return data;
    },
    enabled: leaderboard.length > 0,
  });

  const earnedBadgeIds = new Set(myBadges.map((b: any) => b.badge_id));
  const profileMap = new Map(leaderProfiles.map((p: any) => [p.user_id, p.full_name]));

  const level = gamification?.level || 1;
  const totalPoints = gamification?.total_points || 0;
  const streak = gamification?.streak_days || 0;

  // Badge rate
  const badgePercent = allBadges.length > 0 ? Math.round((myBadges.length / allBadges.length) * 100) : 0;


  return (
    <>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2"><Award className="h-6 w-6" aria-hidden="true" />{t("achievements.title")}</h1>
          <p className="text-sm text-muted-foreground mt-1">{t("achievements.subtitle")}</p>
        </div>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3" aria-label={t("achievements.title")}>
          <div className="stat-card flex items-center gap-3 !p-3 sm:!p-4" role="group" aria-label={t("achievements.currentLevel")}>
            <div className="h-8 w-8 rounded-md bg-muted flex items-center justify-center shrink-0">
              <TrendingUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-lg sm:text-xl font-bold text-foreground leading-tight">Lv.{level}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">{t("achievements.currentLevel")}</p>
            </div>
          </div>
          <div className="stat-card flex items-center gap-3 !p-3 sm:!p-4" role="group" aria-label={t("achievements.totalPoints")}>
            <div className="h-8 w-8 rounded-md bg-warning/10 flex items-center justify-center shrink-0">
              <Zap className="h-4 w-4 text-warning" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-lg sm:text-xl font-bold text-foreground leading-tight">{totalPoints}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">{t("achievements.totalPoints")}</p>
            </div>
          </div>
          <div className="stat-card flex items-center gap-3 !p-3 sm:!p-4" role="group" aria-label={t("achievements.consecutiveDays")}>
            <div className="h-8 w-8 rounded-md bg-destructive/10 flex items-center justify-center shrink-0">
              <Flame className="h-4 w-4 text-destructive" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-lg sm:text-xl font-bold text-foreground leading-tight">{streak}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">{t("achievements.consecutiveDays")}</p>
            </div>
          </div>
          <div className="stat-card flex items-center gap-3 !p-3 sm:!p-4" role="group" aria-label={t("achievements.earnedBadges")}>
            <div className="h-8 w-8 rounded-md bg-success/10 flex items-center justify-center shrink-0">
              <Award className="h-4 w-4 text-success" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-lg sm:text-xl font-bold text-foreground leading-tight">{myBadges.length}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">{t("achievements.earnedBadges")}</p>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-semibold text-foreground">{t("achievements.badgeCollection")}</h2>
            <div className="stat-card !p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Medal className="h-4 w-4 text-warning" aria-hidden="true" />
                  <span className="text-xs font-medium text-foreground">{t("achievements.badgeStatus")}</span>
                </div>
                <span className="text-xs"><span className="font-bold text-foreground">{myBadges.length}</span> <span className="text-muted-foreground">/ {allBadges.length} {t("achievements.badgeUnit", { count: "" }).trim()}</span></span>
              </div>
              <Progress value={badgePercent} className="h-2" />
              <div className="flex items-center justify-between mt-2 text-[11px] text-muted-foreground">
                <span>{t("achievements.badgeAchieved", { percent: badgePercent })}</span>
                <span>{t("achievements.badgeRemaining", { count: Math.max(allBadges.length - myBadges.length, 0) })}</span>
              </div>
            </div>
            {(() => {
              const displayBadges = allBadges.length > 0 ? allBadges : PLACEHOLDER_BADGES;
              return (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {displayBadges.map((badge: any) => {
                    const earned = earnedBadgeIds.has(badge.id);
                    const Icon = badgeIcons[badge.icon] || Star;
                    // Derive a stable i18n key from requirement_type + requirement_value
                    // (DB badges have no `key` column). Falls back to badge.key, then DB text.
                    const reqKey = badge.requirement_type && badge.requirement_value != null
                      ? `${badge.requirement_type}_${badge.requirement_value}`
                      : null;
                    const i18nKey = badge.key || reqKey;
                    const nameText = i18nKey
                      ? t(`achievements.dbBadges.${i18nKey}.name`, { defaultValue: badge.name || "" })
                      : badge.name;
                    const descText = i18nKey
                      ? t(`achievements.dbBadges.${i18nKey}.description`, { defaultValue: badge.description || "" })
                      : badge.description;
                    return (
                      <div key={badge.id} className={`stat-card text-center !p-4 ${!earned ? "opacity-40 grayscale" : ""}`}>
                        <Icon className={`h-8 w-8 mx-auto mb-2 ${earned ? "text-warning" : "text-muted-foreground"}`} />
                        <h3 className="text-sm font-medium text-foreground">{nameText}</h3>
                        <p className="text-[10px] text-muted-foreground mt-1">{descText}</p>
                        {earned && <p className="text-[10px] text-success font-medium mt-1.5">{t("achievements.earned")}</p>}
                      </div>
                    );
                  })}

                </div>
              );
            })()}
          </div>

          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">{t("achievements.leaderboard")}</h2>
            {leaderboard.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("common.noData")}</p>
            ) : (
              <div className="stat-card !p-0 divide-y divide-border">
                {leaderboard.map((entry: any, idx: number) => (
                  <div key={entry.user_id} className="p-3 flex items-center gap-3">
                    <span className={`text-sm font-bold w-6 text-center ${idx < 3 ? "text-warning" : "text-muted-foreground"}`}>
                      {idx + 1}
                    </span>
                    <div className="h-8 w-8 rounded-full bg-accent flex items-center justify-center text-xs font-semibold text-accent-foreground shrink-0">
                      {(profileMap.get(entry.user_id) || "?").slice(0, 1)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{profileMap.get(entry.user_id) || t("common.user")}</p>
                      <p className="text-[10px] text-muted-foreground">Lv.{entry.level || 1}</p>
                    </div>
                    <span className="text-xs font-semibold text-foreground">{entry.total_points || 0}pt</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default StudentAchievements;