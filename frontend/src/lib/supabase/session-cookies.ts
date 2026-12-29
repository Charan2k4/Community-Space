import { env } from "@/lib/env";

/**
 * Names and rules for this site's authentication cookies. No server-only
 * imports: the proxy, the Server Actions and the browser all use this file.
 */
const projectRef = new URL(env.supabaseUrl).hostname.split(".")[0];

/** Supabase stores the session here, in numbered parts (`.0`, `.1`) when it is long. */
const SESSION_COOKIE = `sb-${projectRef}-auth-token`;

/** The session itself or its password-reset helper cookie. Other projects' cookies on the same host do not match. */
export const isAuthCookie = (name: string) => name.startsWith(SESSION_COOKIE);

/** True when a `document.cookie` string holds a session. */
export function hasSessionCookie(cookieHeader: string): boolean {
  return cookieHeader.split(/;\s*/).some((pair) => {
    const [name, value] = pair.split("=", 2);
    return Boolean(value) && (name === SESSION_COOKIE || /^\.\d+$/.test(name.slice(SESSION_COOKIE.length)) && isAuthCookie(name));
  });
}

/**
 * Opening a password-reset link makes Supabase start a real session, because
 * changing the password needs one. This cookie holds that session's id, so the
 * site treats the person as signed out everywhere except on the page where the
 * new password is chosen.
 */
export const RECOVERY_COOKIE = "csb-recovery";
const RECOVERY_LIMIT_SECONDS = 60 * 60;

export const recoveryCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production" && env.siteUrl.startsWith("https://"),
  path: "/",
  // As long as Supabase keeps its own cookie: the marker must never disappear first.
  maxAge: 400 * 24 * 60 * 60,
} as const;

interface SessionClaims {
  session_id?: string;
  amr?: (string | { method: string; timestamp: number })[];
}

export function isRecoverySession(claims: SessionClaims | undefined, marker: string | undefined): boolean {
  return Boolean(marker) && claims?.session_id === marker;
}

/** A reset that was started but not finished may be used for one hour. */
export function isRecoveryTooOld(claims: SessionClaims | undefined, now = Date.now()): boolean {
  const first = claims?.amr?.[0];
  const started = typeof first === "object" ? first.timestamp : 0;
  return now / 1000 - started > RECOVERY_LIMIT_SECONDS;
}
