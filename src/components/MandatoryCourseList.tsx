import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { MandatoryCourse } from "@/hooks/useMandatoryCourses";

const VISIBLE = 3;

/** 필수 과정 목록: 3개까지 보이고 나머지는 접어 둡니다. 시작 전 강의는 「미시작」으로 표시합니다. */
export default function MandatoryCourseList({ items }: { items: MandatoryCourse[] }) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, VISIBLE);
  return (
    <>
      <ul className="min-w-0">
        {shown.map((course) => {
          const done = course.state === "completed";
          const overdue = !done && course.daysLeft !== null && course.daysLeft < 0;
          const due = done || course.daysLeft === null
            ? ""
            : overdue ? t("mandatory.overdue") : course.daysLeft === 0 ? t("mandatory.today") : t("mandatory.daysLeft", { days: course.daysLeft });
          const status = done
            ? t("mandatory.completed", "완료")
            : course.state === "not_started" ? t("mandatory.notStarted", "미시작") : `${t("mandatory.inProgress", "진행 중")} · ${course.progress}%`;
          return (
            <li key={course.id} className="border-b-2 border-border/80 last:border-b-0">
              <Link to={`/student/courses/${course.id}?view=learn`} className="flex min-w-0 items-center gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-medium ${done ? "text-muted-foreground" : "text-foreground"}`}>{course.title}</p>
                  <p className={`mt-0.5 text-xs ${overdue ? "text-destructive" : "text-muted-foreground"}`}>{[status, due].filter(Boolean).join(" · ")}</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
      {items.length > VISIBLE && (
        <Button type="button" variant="ghost" size="sm" className="w-full text-xs text-muted-foreground" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? t("mandatory.showLess", "접기") : `${t("mandatory.showMore", "더 보기")} (${items.length - VISIBLE})`}
        </Button>
      )}
    </>
  );
}
