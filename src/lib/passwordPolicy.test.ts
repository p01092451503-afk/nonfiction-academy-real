import { describe, expect, it } from "vitest";
import {
  PASSWORD_POLICY,
  classifyPasswordRejection,
  isPasswordRejection,
  meetsPasswordPolicy,
  passwordPolicyHint,
  passwordRejectionMessages,
  passwordRejectionText,
} from "./passwordPolicy";

// Returns the Korean fallback with {{vars}} filled in, like i18next would.
const t = (_key: string, fallback: string, options?: Record<string, unknown>) =>
  fallback.replace(/\{\{(\w+)\}\}/g, (_, k) => String(options?.[k] ?? ""));

describe("classifyPasswordRejection", () => {
  it("reports a leaked password as leaked", () => {
    expect(classifyPasswordRejection({ code: "weak_password", reasons: ["pwned"] })).toEqual(["leaked"]);
  });

  it("reports length, character mix and same-as-old separately", () => {
    expect(classifyPasswordRejection({ code: "weak_password", reasons: ["length"] })).toEqual(["length"]);
    expect(classifyPasswordRejection({ code: "weak_password", reasons: ["characters"] })).toEqual(["characters"]);
    expect(
      classifyPasswordRejection({ code: "same_password", message: "New password should be different from the old password." }),
    ).toEqual(["same"]);
  });

  it("keeps every reason when the server gives several", () => {
    // the auth server's real answer to a one-letter password
    const serverBody = {
      code: 422,
      error_code: "weak_password",
      msg: "Password should be at least 6 characters. Password is known to be weak and easy to guess, please choose a different one.",
      weak_password: { reasons: ["length", "pwned"] },
    };
    expect(classifyPasswordRejection(serverBody)).toEqual(["length", "leaked"]);
    expect(classifyPasswordRejection({ code: "weak_password", reasons: ["pwned", "characters", "length"] })).toEqual([
      "length",
      "characters",
      "leaked",
    ]);
  });

  it("says unknown when no reason can be read", () => {
    expect(classifyPasswordRejection({ code: "weak_password", reasons: [] , message: "Weak password" })).toEqual(["unknown"]);
    expect(classifyPasswordRejection({ code: "weak_password", reasons: ["something_new"] })).toEqual(["unknown"]);
    expect(classifyPasswordRejection(new Error("Failed to fetch"))).toEqual(["unknown"]);
    expect(classifyPasswordRejection(undefined)).toEqual(["unknown"]);
  });

  it("reads the message only when the server sent no reason list", () => {
    expect(
      classifyPasswordRejection({ message: "Password is known to be weak and easy to guess, please choose a different one." }),
    ).toEqual(["leaked"]);
    expect(classifyPasswordRejection({ message: "Password should be at least 6 characters." })).toEqual(["length"]);
    // a list wins over the wording
    expect(
      classifyPasswordRejection({ reasons: ["length"], message: "Password is known to be weak and easy to guess" }),
    ).toEqual(["length"]);
  });
});

describe("password rejection wording", () => {
  it("never calls a leaked password easy to guess", () => {
    const text = passwordRejectionText({ code: "weak_password", reasons: ["pwned"] }, t);
    expect(text).toContain("유출");
    expect(text).not.toMatch(/추측|단순|쉬운/);
  });

  it("gives one sentence per reason and the policy's minimum length", () => {
    const messages = passwordRejectionMessages(["length", "leaked"], t);
    expect(messages).toHaveLength(2);
    expect(messages[0]).toContain(`${PASSWORD_POLICY.minLength}자 이상`);
  });

  it("says the reason cannot be confirmed when unknown", () => {
    expect(passwordRejectionText(new Error("boom"), t)).toContain("확인할 수 없습니다");
  });
});

describe("isPasswordRejection", () => {
  it("separates password refusals from other failures", () => {
    expect(isPasswordRejection({ code: "weak_password", reasons: ["pwned"] })).toBe(true);
    expect(isPasswordRejection({ code: "same_password" })).toBe(true);
    expect(isPasswordRejection({ message: "Admin access required" })).toBe(false);
    expect(isPasswordRejection({ message: "A user with this email address has already been registered" })).toBe(false);
  });
});

describe("screen guidance follows the policy", () => {
  it("accepts exactly the minimum length", () => {
    expect(meetsPasswordPolicy("a".repeat(PASSWORD_POLICY.minLength - 1))).toBe(false);
    expect(meetsPasswordPolicy("a".repeat(PASSWORD_POLICY.minLength))).toBe(true);
  });

  it("mentions character sets only when the policy requires them", () => {
    expect(passwordPolicyHint(t)).toBe("6자 이상 입력해 주세요. 다른 곳에서 유출된 적이 있는 비밀번호는 사용할 수 없습니다.");
    const strict = { minLength: 8, requireLetter: true, requireNumber: true, requireSpecial: true, rejectLeaked: true };
    expect(passwordPolicyHint(t, strict)).toContain("8자 이상");
    expect(passwordPolicyHint(t, strict)).toContain("영문·숫자·특수문자");
    expect(meetsPasswordPolicy("abcdefgh", strict)).toBe(false);
    expect(meetsPasswordPolicy("abcdef1!", strict)).toBe(true);
  });
});
