export type OwnPasswordChangeDependencies = {
  change: (currentPassword: string, newPassword: string) => Promise<{ success?: boolean; email?: string }>;
  renew: (email: string, password: string) => Promise<boolean>;
  clearLocal: () => Promise<void>;
};
/** A successful update is irreversible: renewal failure must not claim the update failed. */
export async function changePasswordAndRenew(currentPassword: string, newPassword: string, deps: OwnPasswordChangeDependencies) {
  if (!currentPassword.length) throw { code: "current_password_empty" };
  const result = await deps.change(currentPassword, newPassword);
  if (!result.success) throw { code: "password_update_failed" };
  try {
    if (result.email && await deps.renew(result.email, newPassword)) return "changed" as const;
  } catch {
    // Password already changed; fall through to local-session cleanup and sign-in.
  }
  try { await deps.clearLocal(); } catch { /* navigation is still required */ }
  return "reauth_required" as const;
}
