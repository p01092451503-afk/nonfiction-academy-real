// Keep in step with PASSWORD_POLICY.minLength in src/lib/passwordPolicy.ts
// and the auth server's own setting.
export const PASSWORD_MIN_LENGTH = 6;

export type PasswordRejection = { error: string; code: string; reasons: string[] };

/**
 * When the auth server refused the password itself, the fields the browser
 * needs to explain why (code + reasons, unchanged). Otherwise null.
 */
export function passwordRejection(error: unknown): PasswordRejection | null {
  const e = (error ?? {}) as { code?: unknown; reasons?: unknown; message?: unknown };
  const code = typeof e.code === "string" ? e.code : "";
  const hasReasons = Array.isArray(e.reasons);
  if (code !== "weak_password" && code !== "same_password" && !hasReasons) return null;
  return {
    error: typeof e.message === "string" ? e.message : "Password rejected",
    code: code || "weak_password",
    reasons: hasReasons ? (e.reasons as unknown[]).map(String) : [],
  };
}

export function tooShort(password: string): PasswordRejection | null {
  if (password.length >= PASSWORD_MIN_LENGTH) return null;
  return {
    error: `Password should be at least ${PASSWORD_MIN_LENGTH} characters.`,
    code: "weak_password",
    reasons: ["length"],
  };
}
