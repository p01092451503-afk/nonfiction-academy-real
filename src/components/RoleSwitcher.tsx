import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Shield, GraduationCap, Users, ArrowLeftRight } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useUser } from "@/contexts/UserContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useSystemSettings } from "@/hooks/useSystemSettings";
import { getTeacherRoleLabelKey } from "@/lib/teacherSubtype";
import { useMyGrowthAccess } from "@/features/mygrowth/useMyGrowthAccess";
import { useCapabilities } from "@/features/mygrowth/screens/data";
import { trainerKeepsLearnerSwitch } from "@/features/mygrowth/access";

const roleConfig = {
  admin: { icon: Shield, path: "/admin", labelKey: "roles.admin" },
  teacher: { icon: Users, path: "/teacher", labelKey: "roles.teacher" },
  student: { icon: GraduationCap, path: "/student", labelKey: "roles.student" },
} as const;

const RoleSwitcher = () => {
  const { roles, isAdmin, isTeacher } = useUserRole();
  const { profile } = useUser();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { teacherRoleEnabled } = useSystemSettings();
  const switchLabel = t('roles.switchRole', '역할 전환');

  const teacherLabelKey = getTeacherRoleLabelKey(profile?.position);

  // 2026-12-08 검수 E2: 역할 전환은 관리자에게만 남깁니다(트레이너 ↔ 학습자).
  // 기존 아카데미 「러닝 리더」 권한 사용자는 러닝 리더 화면과 학습 화면을 오가는 유일한 길이므로 그대로 둡니다.
  // TODO(고객 확인 대기): 새 러닝리더 역할이 확정되면 이 예외를 정리합니다.
  const keepsSwitch = isAdmin || (isTeacher && teacherRoleEnabled);
  // 2026-12-20: 관리자 권한이 없는 트레이너는 고객 확인 전까지 학습 화면으로 가는 길을 유지합니다.
  const growth = useMyGrowthAccess();
  const caps = useCapabilities(growth.navigationAllowed && !isAdmin);
  const trainerSwitch = growth.navigationAllowed && !caps.isError && trainerKeepsLearnerSwitch(roles, caps.data);

  // Map roles to switchable dashboard roles (super_admin → admin)
  const switchableRoles = (Array.from(
    new Set(roles.map((r) => (r === "super_admin" ? "admin" : r)))
  ).filter((r) => r in roleConfig) as Array<keyof typeof roleConfig>)
    .filter((r) => (r === "teacher" ? teacherRoleEnabled : true));

  if (!trainerSwitch && (!keepsSwitch || switchableRoles.length <= 1)) return null;

  // Trigger button: shield + arrows + "역할 전환"
  const Trigger = (
    <Button
      variant="outline"
      size="sm"
      className="h-9 gap-1.5 rounded-full px-3 text-xs font-medium"
      aria-label={switchLabel}
    >
      <Shield className="h-3.5 w-3.5" aria-hidden="true" />
      <ArrowLeftRight className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
      <span>{switchLabel}</span>
    </Button>
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{Trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[160px]">
        {trainerSwitch && (
          <>
            <DropdownMenuItem onClick={() => navigate("/trainer/my-growth/workspace/training")} className="text-xs gap-2">
              <Users className="h-3.5 w-3.5" />
              {t("roles.trainerView", "트레이너")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/student")} className="text-xs gap-2">
              <GraduationCap className="h-3.5 w-3.5" />
              {t("roles.student")}
            </DropdownMenuItem>
          </>
        )}
        {!trainerSwitch && switchableRoles.map((role) => {
          const config = roleConfig[role];
          if (!config) return null;
          const Icon = config.icon;
          // 관리자 화면은 고객사 용어에 맞춰 「트레이너」로 표시합니다.
          const labelKey = role === "teacher" ? teacherLabelKey : role === "admin" ? "roles.trainerView" : config.labelKey;
          return (
            <DropdownMenuItem
              key={role}
              onClick={() => navigate(config.path)}
              className="text-xs gap-2"
            >
              <Icon className="h-3.5 w-3.5" />
              {role === "admin" ? t(labelKey, "트레이너") : t(labelKey)}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default RoleSwitcher;
