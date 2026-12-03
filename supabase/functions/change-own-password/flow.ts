import { passwordRejection, tooShort } from "../_shared/passwordError.ts";

type User = { id: string; email?: string };
type AuthFailure = { code?: string; message?: string; reasons?: string[] };
export type ChangePasswordDependencies = {
  caller: () => Promise<User | null>;
  hasPassword: (id: string) => Promise<boolean>;
  verify: (email: string, password: string) => Promise<{ userId?: string; error?: AuthFailure }>;
  update: (id: string, password: string) => Promise<AuthFailure | null>;
};
export async function changeOwnPassword(body: unknown, deps: ChangePasswordDependencies) {
  const fail = (status: number, code: string) => ({ status, body: { success: false, code } });
  const user = await deps.caller();
  if (!user) return fail(401, "session_not_found");
  const input = (body ?? {}) as Record<string, unknown>;
  if (typeof input.currentPassword !== "string" || !input.currentPassword.length) return fail(400, "current_password_empty");
  if (typeof input.newPassword !== "string") return fail(400, "invalid_input");
  // Only an existence bit is read; never expose or transfer a stored hash.
  if (!user.email || !(await deps.hasPassword(user.id))) return fail(409, "current_password_unavailable");
  const verified = await deps.verify(user.email, input.currentPassword);
  if (verified.error) {
    if (verified.error.code === "invalid_credentials") return fail(400, "current_password_incorrect");
    return fail(503, verified.error.code || "current_password_verification_failed");
  }
  if (verified.userId !== user.id) return fail(503, "current_password_verification_failed");
  if (input.currentPassword === input.newPassword) return { status: 422, body: { success: false, code: "same_password", reasons: [] } };
  const short = tooShort(input.newPassword);
  if (short) return { status: 422, body: { success: false, ...short } };
  const error = await deps.update(user.id, input.newPassword);
  if (error) {
    const rejection = passwordRejection(error);
    if (rejection) return { status: 422, body: { success: false, ...rejection } };
    return fail(502, error.code || "password_update_failed");
  }
  return { status: 200, body: { success: true, email: user.email } };
}
