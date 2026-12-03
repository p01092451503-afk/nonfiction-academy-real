import { describe, expect, it, vi } from "vitest";
import { changeOwnPassword, type ChangePasswordDependencies } from "../../supabase/functions/change-own-password/flow";
import { changePasswordAndRenew } from "./ownPasswordChange";
import { ownPasswordErrorText, classifyPasswordRejection } from "./passwordPolicy";
const old = "test-old-password";
const next = "test-new-password";
const dependencies = (): ChangePasswordDependencies => ({
  caller: vi.fn(async () => ({ id: "test-user", email: "test@example.invalid" })),
  hasPassword: vi.fn(async () => true),
  verify: vi.fn(async () => ({ userId: "test-user" })),
  update: vi.fn(async () => null),
});
const t = (_key: string, fallback: string) => fallback;
describe("own-password server flow", () => {
  it("requires a logged-in user before touching passwords", async () => {
    const d = dependencies(); d.caller = vi.fn(async () => null);
    expect((await changeOwnPassword({ currentPassword: old, newPassword: next }, d)).body.code).toBe("session_not_found");
    expect(d.verify).not.toHaveBeenCalled(); expect(d.update).not.toHaveBeenCalled();
  });
  it("requires the current password and never updates when empty", async () => {
    const d = dependencies();
    expect((await changeOwnPassword({ currentPassword: "", newPassword: next }, d)).body.code).toBe("current_password_empty");
    expect(d.update).not.toHaveBeenCalled();
  });
  it("distinguishes accounts with no password", async () => {
    const d = dependencies(); d.hasPassword = vi.fn(async () => false);
    expect((await changeOwnPassword({ currentPassword: old, newPassword: next }, d)).body.code).toBe("current_password_unavailable");
    expect(d.verify).not.toHaveBeenCalled(); expect(d.update).not.toHaveBeenCalled();
  });
  it("wrong current password cannot change anything", async () => {
    const d = dependencies(); d.verify = vi.fn(async () => ({ error: { code: "invalid_credentials" } }));
    expect((await changeOwnPassword({ currentPassword: old, newPassword: next }, d)).body.code).toBe("current_password_incorrect");
    expect(d.update).not.toHaveBeenCalled();
  });
  it("verification outage is not called an incorrect password", async () => {
    const d = dependencies(); d.verify = vi.fn(async () => ({ error: { code: "unexpected_failure" } }));
    expect((await changeOwnPassword({ currentPassword: old, newPassword: next }, d)).body.code).toBe("unexpected_failure");
    expect(d.update).not.toHaveBeenCalled();
  });
  it("binds the password grant to the authenticated caller", async () => {
    const d = dependencies(); d.verify = vi.fn(async () => ({ userId: "other-user" }));
    expect((await changeOwnPassword({ currentPassword: old, newPassword: next }, d)).status).toBe(503);
    expect(d.update).not.toHaveBeenCalled();
  });
  it("changes only the caller after verification", async () => {
    const d = dependencies();
    expect((await changeOwnPassword({ userId: "other-user", currentPassword: old, newPassword: next }, d)).status).toBe(200);
    expect(d.verify).toHaveBeenCalledWith("test@example.invalid", old);
    expect(d.update).toHaveBeenCalledWith("test-user", next);
  });
  it("rejects the same password without an update", async () => {
    const d = dependencies();
    expect((await changeOwnPassword({ currentPassword: old, newPassword: old }, d)).body.code).toBe("same_password");
    expect(d.update).not.toHaveBeenCalled();
  });
  it("requires 6 characters and passes multiple server reasons through", async () => {
    const d = dependencies();
    const short = await changeOwnPassword({ currentPassword: old, newPassword: "12345" }, d);
    expect("reasons" in short.body ? short.body.reasons : []).toEqual(["length"]);
    expect(d.update).not.toHaveBeenCalled();
    d.update = vi.fn(async () => ({ code: "weak_password", reasons: ["pwned", "characters"] }));
    const r = await changeOwnPassword({ currentPassword: old, newPassword: "123456" }, d);
    expect(classifyPasswordRejection(r.body)).toEqual(["characters", "leaked"]);
  });
});
describe("immediate session renewal", () => {
  it("uses the new password and does not clear a successful login", async () => {
    const deps = { change: vi.fn(async () => ({ success: true, email: "test@example.invalid" })), renew: vi.fn(async () => true), clearLocal: vi.fn(async () => {}) };
    expect(await changePasswordAndRenew(old, next, deps)).toBe("changed");
    expect(deps.renew).toHaveBeenCalledWith("test@example.invalid", next); expect(deps.clearLocal).not.toHaveBeenCalled();
  });
  it("returns changed-but-sign-in-needed when renewal throws", async () => {
    const deps = { change: vi.fn(async () => ({ success: true, email: "test@example.invalid" })), renew: vi.fn(async () => { throw new Error("offline"); }), clearLocal: vi.fn(async () => {}) };
    expect(await changePasswordAndRenew(old, next, deps)).toBe("reauth_required"); expect(deps.clearLocal).toHaveBeenCalledOnce();
  });
  it("never renews or logs out when update fails", async () => {
    const deps = { change: vi.fn(async () => { throw { code: "same_password" }; }), renew: vi.fn(async () => true), clearLocal: vi.fn(async () => {}) };
    await expect(changePasswordAndRenew(old, next, deps)).rejects.toEqual({ code: "same_password" });
    expect(deps.renew).not.toHaveBeenCalled(); expect(deps.clearLocal).not.toHaveBeenCalled();
  });
  it("never guesses an unknown auth error and retains its code", () => {
    expect(ownPasswordErrorText({ code: "unexpected_failure" }, t)).toContain("unexpected_failure");
    expect(ownPasswordErrorText({ code: "unexpected_failure" }, t)).not.toMatch(/유출|짧|맞지/);
  });
});
