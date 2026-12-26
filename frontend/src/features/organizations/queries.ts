import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { MembershipRole, Organization } from "@/types/app";

export interface MyOrganization {
  membershipId: string;
  role: MembershipRole;
  organization: Organization;
}

/** Organizations the user belongs to, with their membership role. */
export async function getMyOrganizations(userId: string): Promise<MyOrganization[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organization_members")
    .select("id, membership_role, organizations(*)")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load organizations: ${error.message}`);
  return (data ?? [])
    .filter((m) => m.organizations)
    .map((m) => ({ membershipId: m.id, role: m.membership_role, organization: m.organizations as Organization }));
}

export const MANAGER_ROLES: MembershipRole[] = ["owner", "admin", "manager"];
export const ADMIN_ROLES: MembershipRole[] = ["owner", "admin"];

export async function getManageableOrganizations(userId: string) {
  const all = await getMyOrganizations(userId);
  return all.filter((m) => MANAGER_ROLES.includes(m.role));
}

export interface OrganizationMemberRow {
  id: string;
  userId: string;
  role: MembershipRole;
  createdAt: string;
  fullName: string;
  email: string | null;
}

/** Full organization view for one of its members (null when not a member). */
export async function getOrganizationForMember(organizationId: string, userId: string) {
  const supabase = await createClient();
  const [{ data: org }, { data: me }] = await Promise.all([
    supabase.from("organizations").select("*").eq("id", organizationId).maybeSingle().throwOnError(),
    supabase
      .from("organization_members")
      .select("membership_role")
      .eq("organization_id", organizationId)
      .eq("user_id", userId)
      .maybeSingle()
      .throwOnError(),
  ]);
  if (!org || !me) return null;

  const [{ data: members }, { data: spaces }] = await Promise.all([
    supabase
      .from("organization_members")
      .select("id, user_id, membership_role, created_at, profiles(full_name, email)")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: true })
      .throwOnError(),
    supabase
      .from("spaces")
      .select("id, space_name, city, neighbourhood, listing_status, capacity, owner_id, updated_at")
      .eq("organization_id", organizationId)
      .order("updated_at", { ascending: false })
      .throwOnError(),
  ]);

  const memberRows: OrganizationMemberRow[] = (members ?? []).map((m) => ({
    id: m.id,
    userId: m.user_id,
    role: m.membership_role,
    createdAt: m.created_at,
    fullName: m.profiles?.full_name || "Member",
    email: m.profiles?.email ?? null,
  }));

  return { organization: org, myRole: me.membership_role, members: memberRows, spaces: spaces ?? [] };
}

/** Public organization profile (visible when it has published listings). */
export async function getPublicOrganization(organizationId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("organizations").select("*").eq("id", organizationId).maybeSingle().throwOnError();
  return data;
}

/** Verification requests and decisions, newest first (RLS: the organisation's managers and administrators). */
export async function getOrganizationReviews(organizationId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organization_reviews")
    .select("id, status, comments, created_at")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(`Could not load the verification history: ${error.message}`);
  return data ?? [];
}
