import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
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
 * The signed-in user with profile and roles, or null.
 * Cached per request (React cache), so layouts and pages can all call it.
 * Identity comes from the verified JWT (getClaims); roles come from the
 * database, never from anything the browser sends. A failed read is an error, not
 * "no roles": otherwise an administrator would briefly be told a page is missing.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;

  const [profileResult, rolesResult, restrictionResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, general_location, profile_photo")
      .eq("id", userId)
      .maybeSingle()
      .throwOnError(),
    supabase.from("user_roles").select("role").eq("user_id", userId).throwOnError(),
    supabase.from("account_restrictions").select("reason").eq("user_id", userId).maybeSingle().throwOnError(),
  ]);

  const profile = profileResult.data;
  return {
    id: userId,
    email: profile?.email ?? (typeof data.claims.email === "string" ? data.claims.email : ""),
    fullName: profile?.full_name ?? "",
    phone: profile?.phone ?? null,
    generalLocation: profile?.general_location ?? null,
    profilePhoto: profile?.profile_photo ?? null,
    roles: (rolesResult.data ?? []).map((r) => r.role),
    restriction: restrictionResult.data ?? null,
  };
});

export function hasRole(user: SessionUser | null, role: AppRole): boolean {
  return Boolean(user?.roles.includes(role));
}

/** Use in pages/layouts: redirects to login when nobody is signed in. */
export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  }
  return user;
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
