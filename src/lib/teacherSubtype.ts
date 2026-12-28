// Teacher (강사) subtype helpers.
// DB role stays `teacher`; the subtype is stored as free text in profiles.position
// so we can show 러닝리더 vs 러닝매니저 without touching RLS or the role enum.

export type TeacherSubtype = "leader" | "manager";

export const TEACHER_SUBTYPE_VALUES = {
  leader: "러닝리더",
  manager: "러닝매니저",
} as const;

/** 직함이 「러닝매니저」인지. 「스토어매니저」 같은 직함은 해당하지 않습니다(서버와 같은 기준). */
export const isLearningManagerPosition = (position?: string | null): boolean =>
  ["러닝매니저", "learningmanager"].includes((position ?? "").replace(/ /g, "").toLowerCase());

/**
 * Detect the teacher subtype from a free-text position value.
 * Defaults to "leader" (러닝리더) when nothing matches.
 */
export const getTeacherSubtype = (position?: string | null): TeacherSubtype =>
  isLearningManagerPosition(position) ? "manager" : "leader";

/**
 * i18n key for the teacher label, taking subtype into account.
 */
export const getTeacherRoleLabelKey = (position?: string | null): string => {
  return getTeacherSubtype(position) === "manager"
    ? "roles.learningManager"
    : "roles.learningLeader";
};
