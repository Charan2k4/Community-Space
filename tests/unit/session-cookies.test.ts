import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ env: { supabaseUrl: "https://abcdefgh.supabase.co", siteUrl: "http://localhost:3000" } }));
const { hasSessionCookie, isAuthCookie, isRecoverySession, isRecoveryTooOld } = await import("@/lib/supabase/session-cookies");

describe("this site's session cookies", () => {
  it("recognises the session, its numbered parts and the reset helper cookie, and nothing else", () => {
    for (const name of ["sb-abcdefgh-auth-token", "sb-abcdefgh-auth-token.0", "sb-abcdefgh-auth-token-code-verifier"]) expect(isAuthCookie(name)).toBe(true);
    // Another project on the same host (localhost) keeps its own session.
    for (const name of ["sb-otherproject-auth-token", "theme", "csb-recovery"]) expect(isAuthCookie(name)).toBe(false);
  });

  it("sees a session only when a session cookie has a value", () => {
    expect(hasSessionCookie("theme=dark; sb-abcdefgh-auth-token.0=base64-xyz; sb-abcdefgh-auth-token.1=abc")).toBe(true);
    expect(hasSessionCookie("sb-abcdefgh-auth-token=base64-xyz")).toBe(true);
    expect(hasSessionCookie("sb-abcdefgh-auth-token=; theme=dark")).toBe(false);
    expect(hasSessionCookie("sb-abcdefgh-auth-token-code-verifier=abc")).toBe(false);
    expect(hasSessionCookie("sb-otherproject-auth-token=abc")).toBe(false);
    expect(hasSessionCookie("")).toBe(false);
  });
});

describe("password-reset sessions", () => {
  const now = Date.parse("2026-12-29T12:00:00Z");
  const claims = (minutesAgo: number) => ({ session_id: "s1", amr: [{ method: "otp", timestamp: now / 1000 - minutesAgo * 60 }] });

  it("only marks the session the reset link created", () => {
    expect(isRecoverySession(claims(1), "s1")).toBe(true);
    expect(isRecoverySession(claims(1), "s2")).toBe(false);
    expect(isRecoverySession(claims(1), undefined)).toBe(false);
    expect(isRecoverySession({}, "")).toBe(false);
    expect(isRecoverySession(undefined, "s1")).toBe(false);
  });

  it("can be used for one hour", () => {
    expect(isRecoveryTooOld(claims(59), now)).toBe(false);
    expect(isRecoveryTooOld(claims(61), now)).toBe(true);
    expect(isRecoveryTooOld({ session_id: "s1" }, now)).toBe(true);
  });
});
