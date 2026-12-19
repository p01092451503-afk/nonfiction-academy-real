/** 학습자 상세 행을 국가·지점 단위로 묶어 평균을 냅니다(이러닝 대시보드 ③④). */
export interface RegionLearnerRow {
  department_name: string | null;
  country: string | null;
  completed_courses: number;
  avg_progress: number;
  learning_minutes: number;
}

export interface RegionStat {
  key: string;
  label: string;
  country: string;
  learners: number;
  avgProgress: number;
  avgCompleted: number;
  avgMinutes: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function groupRegion(rows: RegionLearnerRow[], by: "country" | "branch"): RegionStat[] {
  const map = new Map<string, { label: string; country: string; n: number; p: number; c: number; m: number }>();
  for (const r of rows) {
    const country = (r.country || "").trim().toUpperCase();
    const branch = (r.department_name || "").trim();
    if (by === "branch" && !branch) continue; // 소속 지점이 없는 회원은 지점 순위에서 제외
    const key = by === "country" ? country : `${country}|${branch}`;
    const g = map.get(key) ?? { label: by === "country" ? country : branch, country, n: 0, p: 0, c: 0, m: 0 };
    g.n += 1;
    g.p += Number(r.avg_progress) || 0;
    g.c += Number(r.completed_courses) || 0;
    g.m += Number(r.learning_minutes) || 0;
    map.set(key, g);
  }
  return Array.from(map.entries()).map(([key, g]) => ({
    key,
    label: g.label,
    country: g.country,
    learners: g.n,
    avgProgress: round1(g.p / g.n),
    avgCompleted: round1(g.c / g.n),
    avgMinutes: Math.round(g.m / g.n),
  }));
}

/** 우수 지점: 평균 진행률 높은 순 5곳. */
export function topBranches(stats: RegionStat[], n = 5): RegionStat[] {
  return [...stats].sort((a, b) => b.avgProgress - a.avgProgress || b.avgMinutes - a.avgMinutes || a.label.localeCompare(b.label)).slice(0, n);
}

/** 주의 필요 지점: 학습자 3명 이상인 지점 중 평균 진행률 낮은 순 5곳(기존 글로벌 대시보드의 인원 기준 유지). */
export function watchBranches(stats: RegionStat[], n = 5, minLearners = 3): RegionStat[] {
  return stats
    .filter((s) => s.learners >= minLearners)
    .sort((a, b) => a.avgProgress - b.avgProgress || a.avgMinutes - b.avgMinutes || a.label.localeCompare(b.label))
    .slice(0, n);
}
