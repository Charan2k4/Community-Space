import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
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
}

/**
 * The signed-in user with profile and roles, or null.
 * Cached per request (React cache), so layouts and pages can all call it.
 * Identity comes from the verified JWT (getClaims); roles come from the
 * database, never from anything the browser sends.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;

  const [profileResult, rolesResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, general_location, profile_photo")
      .eq("id", userId)
      .maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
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
