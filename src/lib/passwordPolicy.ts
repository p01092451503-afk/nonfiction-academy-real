/**
 * Password policy shown on screens, and the mapping from a server rejection
 * to the reasons we tell the user.
 *
 * PASSWORD_POLICY mirrors the auth server's settings (min length, required
 * character sets, leaked-password check). Change it only together with the
 * server setting; supabase/functions/_shared/passwordError.ts holds the same
 * minimum length for the admin functions.
 */
export const PASSWORD_POLICY = {
  minLength: 6,
  requireLetter: false,
  requireNumber: false,
  requireSpecial: false,
  rejectLeaked: true,
} as const;

export type PasswordPolicy = {
  minLength: number;
  requireLetter: boolean;
  requireNumber: boolean;
  requireSpecial: boolean;
  rejectLeaked: boolean;
};

export type PasswordRejectionReason = "length" | "characters" | "leaked" | "same" | "unknown";

const REASON_ORDER: PasswordRejectionReason[] = ["length", "characters", "leaked", "same", "unknown"];

type TFn = (key: string, fallback: string, options?: Record<string, unknown>) => string;

export type PasswordRequirement = { key: "length" | "letter" | "number" | "special"; ok: boolean };

/** Requirements the browser can check before sending, per the policy. */
export function passwordRequirements(password: string, policy: PasswordPolicy = PASSWORD_POLICY): PasswordRequirement[] {
  const list: PasswordRequirement[] = [{ key: "length", ok: password.length >= policy.minLength }];
  if (policy.requireLetter) list.push({ key: "letter", ok: /[A-Za-z]/.test(password) });
  if (policy.requireNumber) list.push({ key: "number", ok: /\d/.test(password) });
  if (policy.requireSpecial) list.push({ key: "special", ok: /[^A-Za-z0-9]/.test(password) });
  return list;
}

export function meetsPasswordPolicy(password: string, policy: PasswordPolicy = PASSWORD_POLICY): boolean {
  return passwordRequirements(password, policy).every((r) => r.ok);
}

function fields(input: unknown): { code: string; reasons: unknown[] | null; message: string } {
  const e = (input ?? {}) as Record<string, any>;
  const rawReasons = Array.isArray(e.reasons)
    ? e.reasons
    : Array.isArray(e.weak_password?.reasons)
      ? e.weak_password.reasons
      : null;
  const code = String(e.code ?? e.error_code ?? "");
  const message = String(
    typeof input === "string" ? input : e.message ?? e.msg ?? (typeof e.error === "string" ? e.error : "") ?? "",
  );
  return { code, reasons: rawReasons, message };
}

function fromMessage(message: string): PasswordRejectionReason[] {
  const m = message.toLowerCase();
  const out: PasswordRejectionReason[] = [];
  if (/should be at least \d+ characters|at least \d+ characters|min \d+ chars|>= ?\d+ chars/.test(m)) out.push("length");
  if (/should contain at least one character/.test(m)) out.push("characters");
  if (/known to be weak|pwned|data breach|compromised/.test(m)) out.push("leaked");
  if (/different from the old password|same_password/.test(m)) out.push("same");
  return out;
}

/** True when the error is the server refusing the password itself. */
export function isPasswordRejection(input: unknown): boolean {
  const { code, reasons, message } = fields(input);
  return code === "weak_password" || code === "same_password" || reasons !== null || fromMessage(message).length > 0;
}

/**
 * Reasons for a refused password, as the server reported them.
 * The server's `reasons` list wins; the message text is read only when no
 * list came. Anything we cannot recognise is "unknown" — never guessed.
 */
export function classifyPasswordRejection(input: unknown): PasswordRejectionReason[] {
  const { code, reasons, message } = fields(input);
  const found = new Set<PasswordRejectionReason>();

  if (reasons && reasons.length > 0) {
    for (const r of reasons) {
      if (r === "length") found.add("length");
      else if (r === "characters") found.add("characters");
      else if (r === "pwned") found.add("leaked");
      else found.add("unknown");
    }
  } else {
    fromMessage(message).forEach((r) => found.add(r));
  }
  if (code === "same_password") found.add("same");
  if (found.size === 0) found.add("unknown");
  return REASON_ORDER.filter((r) => found.has(r));
}

/** One sentence per reason, in the user's language. */
export function passwordRejectionMessages(
  reasons: PasswordRejectionReason[],
  t: TFn,
  policy: PasswordPolicy = PASSWORD_POLICY,
): string[] {
  return reasons.map((r) => {
    switch (r) {
      case "length":
        return t("passwordPolicy.rejectLength", "비밀번호가 너무 짧습니다. {{min}}자 이상으로 입력해 주세요.", { min: policy.minLength });
      case "characters":
        return t("passwordPolicy.rejectCharacters", "문자 조합이 부족합니다. 영문 대문자·소문자, 숫자, 특수문자를 섞어 입력해 주세요.");
      case "leaked":
        return t("passwordPolicy.rejectLeaked", "다른 곳에서 유출된 적이 있는 비밀번호라 사용할 수 없습니다. 다른 비밀번호를 입력해 주세요.");
      case "same":
        return t("passwordPolicy.rejectSame", "기존 비밀번호와 같습니다. 다른 비밀번호를 입력해 주세요.");
      default:
        return t("passwordPolicy.rejectUnknown", "비밀번호가 거절되었지만 사유를 확인할 수 없습니다. 다른 비밀번호로 다시 시도해 주세요.");
    }
  });
}

/** Text for a toast: every reason, joined. */
export function passwordRejectionText(input: unknown, t: TFn, policy: PasswordPolicy = PASSWORD_POLICY): string {
  return passwordRejectionMessages(classifyPasswordRejection(input), t, policy).join(" ");
}

/** The policy as one line of guidance under a password field. */
export function passwordPolicyHint(t: TFn, policy: PasswordPolicy = PASSWORD_POLICY): string {
  const parts = [t("passwordPolicy.hintLength", "{{min}}자 이상 입력해 주세요.", { min: policy.minLength })];
  const sets: string[] = [];
  if (policy.requireLetter) sets.push(t("passwordPolicy.setLetter", "영문"));
  if (policy.requireNumber) sets.push(t("passwordPolicy.setNumber", "숫자"));
  if (policy.requireSpecial) sets.push(t("passwordPolicy.setSpecial", "특수문자"));
  if (sets.length > 0) {
    parts.push(t("passwordPolicy.hintCharacters", "{{sets}}를 모두 포함해야 합니다.", { sets: sets.join("·") }));
  }
  if (policy.rejectLeaked) {
    parts.push(t("passwordPolicy.hintLeaked", "다른 곳에서 유출된 적이 있는 비밀번호는 사용할 수 없습니다."));
  }
  return parts.join(" ");
}

/**
 * Body of a failed edge-function call ({ error, code, reasons }), or the
 * error itself when the response cannot be read.
 */
export async function readFunctionError(error: unknown): Promise<Record<string, unknown>> {
  const ctx = (error as any)?.context;
  if (ctx && typeof ctx.clone === "function") {
    try {
      const body = await ctx.clone().json();
      if (body && typeof body === "object") {
        return { ...body, message: typeof body.error === "string" ? body.error : (error as any)?.message };
      }
    } catch {
      // not JSON: fall through
    }
  }
  return { message: (error as any)?.message ?? String(error) };
}

/** Own-password errors are distinct from new-password policy refusals. */
export function ownPasswordErrorText(input: unknown, t: TFn): string {
  const { code } = fields(input);
  switch (code) {
    case "current_password_empty":
    case "current_password_required":
      return t("passwordPolicy.currentRequired", "현재 비밀번호를 입력해 주세요.");
    case "current_password_incorrect":
      return t("passwordPolicy.currentIncorrect", "현재 비밀번호가 맞지 않습니다. 대소문자와 한/영 입력 상태를 확인해 주세요.");
    case "current_password_unavailable":
      return t("passwordPolicy.currentUnavailable", "비밀번호를 설정한 적이 없는 계정 등은 현재 비밀번호를 확인할 수 없습니다. 로그인 화면의 비밀번호 찾기를 이용해 주세요.");
    case "session_not_found":
    case "session_expired":
    case "bad_jwt":
      return t("passwordPolicy.sessionMissing", "로그인 세션이 없습니다. 다시 로그인한 뒤 변경해 주세요.");
  }
  if (isPasswordRejection(input)) {
    const text = passwordRejectionText(input, t);
    if (!classifyPasswordRejection(input).includes("unknown")) return text;
    return `${text} (${t("passwordPolicy.errorCode", "오류 코드")}: ${code || "unknown_error"})`;
  }
  return `${t("passwordPolicy.changeFailed", "비밀번호 변경을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.")} (${t("passwordPolicy.errorCode", "오류 코드")}: ${code || "unknown_error"})`;
}

export function passwordChangedSignInText(t: TFn): string {
  return t("passwordPolicy.changedSignIn", "비밀번호는 변경되었습니다. 새 비밀번호로 다시 로그인해 주세요");
}
