import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { REQUESTED_PATH_HEADER, ROUTES, safeNextPath, withNext } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import { isRecoverySession, RECOVERY_COOKIE } from "@/lib/supabase/session-cookies";
import type { AppRole } from "@/types/app";

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  generalLocation: string | null;
  profilePhoto: string | null;
  roles: AppRole[];
  /** Set when an administrator has restricted the account; the database blocks every change. */
  restriction: { reason: string } | null;
}

/**
 * Reads the session once per request (React cache), so layouts and pages can all
 * ask for it.
 *  - Identity comes from the verified JWT (getClaims).
 *  - A JWT stays valid until it runs out, even after signing out. So the Auth
 *    server is also asked whether the session still exists (getUser), at the same
 *    time as the profile is read. `ended` means the cookies outlived the session.
 *  - Roles come from the database, never from anything the browser sends. A failed
 *    read is an error, not "no roles": otherwise an administrator would briefly be
 *    told a page is missing.
 */
const readSession = cache(async (): Promise<{ user: SessionUser | null; ended: boolean }> => {
  const [supabase, cookieStore] = await Promise.all([createClient(), cookies()]);
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return { user: null, ended: false };
  if (isRecoverySession(data.claims, cookieStore.get(RECOVERY_COOKIE)?.value)) return { user: null, ended: false };

  const reads = Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, general_location, profile_photo")
      .eq("id", userId)
      .maybeSingle()
      .throwOnError(),
    supabase.from("user_roles").select("role").eq("user_id", userId).throwOnError(),
    supabase.from("account_restrictions").select("reason").eq("user_id", userId).maybeSingle().throwOnError(),
  ]);
  reads.catch(() => {}); // awaited below, unless the session turns out to have ended

  const { error: sessionError } = await supabase.auth.getUser();
  if (sessionError) {
    // 401, 403 and 404 mean "no such session" (or user). Anything else is a connection problem.
    if (sessionError.status && sessionError.status >= 400 && sessionError.status < 429) return { user: null, ended: true };
    throw sessionError;
  }

  const [profileResult, rolesResult, restrictionResult] = await reads;
  const profile = profileResult.data;
  const user: SessionUser = {
    id: userId,
    email: profile?.email ?? (typeof data.claims.email === "string" ? data.claims.email : ""),
    fullName: profile?.full_name ?? "",
    phone: profile?.phone ?? null,
    generalLocation: profile?.general_location ?? null,
    profilePhoto: profile?.profile_photo ?? null,
    roles: (rolesResult.data ?? []).map((r) => r.role),
    restriction: restrictionResult.data ?? null,
  };
  return { user, ended: false };
});

/** The signed-in user with profile and roles, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  return (await readSession()).user;
}

export function hasRole(user: SessionUser | null, role: AppRole): boolean {
  return Boolean(user?.roles.includes(role));
}

/** Use in pages/layouts: redirects to sign-in when nobody is signed in, and back to the same page afterwards. */
export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const { user, ended } = await readSession();
  if (user) return user;
  const next = safeNextPath((await headers()).get(REQUESTED_PATH_HEADER), nextPath);
  redirect(withNext(ended ? ROUTES.sessionEnded : ROUTES.login, next));
}

/**
 * For administrator Server Actions and pages. The database functions check the
 * role again, so this is an early, friendly refusal and not the only guard.
 */
export async function getAdminUser(): Promise<SessionUser | null> {
  const user = await getSessionUser();
  return hasRole(user, "admin") ? user : null;
}

/** For administrator pages: signed-out visitors go to sign-in, everyone else sees "not found" (the layout explains why). */
export async function requireAdmin(nextPath: string): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (!hasRole(user, "admin")) notFound();
  return user;
}
