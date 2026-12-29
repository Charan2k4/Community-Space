import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { SPACE_COLUMNS, getListingReview, getSpaceLocation } from "@/features/spaces/queries";
import type {
  AppRole,
  BookingStatus,
  ListingStatus,
  ReportCategory,
  ReportStatus,
  SpaceCategory,
  SpaceWomenFeatures,
  VerificationRequestStatus,
  VerificationStatus,
} from "@/types/app";

/*
 * Reads for the administration area. They run as the signed-in administrator:
 * Row Level Security and require_admin() decide what comes back, so none of
 * these need (or use) the service-role key.
 */

export const ADMIN_PAGE_SIZE = 20;
const range = (page: number) => [(page - 1) * ADMIN_PAGE_SIZE, page * ADMIN_PAGE_SIZE - 1] as const;
/** `%term%` for ilike, with the pattern characters in the term taken literally. */
const like = (term: string) => `%${term.replace(/[\\%_]/g, "\\$&")}%`;

function must<T>(result: { data: T | null; error: { message: string } | null }, what: string): T {
  if (result.error || result.data === null) throw new Error(`Could not load ${what}: ${result.error?.message ?? "no data"}`);
  return result.data;
}

export interface AdminStatistics {
  users: number;
  seekers: number;
  owners: number;
  restricted_users: number;
  organizations: number;
  active_organizations: number;
  pending_organizations: number;
  listings: number;
  approved_listings: number;
  pending_listings: number;
  edited_listings: number;
  bookings: number;
  bookings_by_status: Partial<Record<BookingStatus, number>>;
  listings_by_category: Partial<Record<SpaceCategory, number>>;
  women_friendly: number;
  women_only: number;
  verified: number;
  pending_verifications: number;
  reports: number;
  open_reports: number;
  reported_listings: number;
  reports_by_category: Partial<Record<ReportCategory, number>>;
}

/** Cached per request: the layout (badges) and the page show the same figures. */
export const getAdminStatistics = cache(async (): Promise<AdminStatistics> => {
  const db = await createClient();
  return must(await db.rpc("get_admin_statistics"), "statistics") as unknown as AdminStatistics;
});

export async function getMonthlyActivity(months: number) {
  const db = await createClient();
  return must(await db.rpc("get_admin_monthly_activity", { p_months: months }), "monthly activity");
}

// Listings --------------------------------------------------------------------
export type ListingFilter = "review" | "all" | ListingStatus;

export async function getAdminListings({ filter, q, page }: { filter: ListingFilter; q: string; page: number }) {
  const db = await createClient();
  let query = db
    .from("spaces")
    .select(
      "id, space_name, category, city, listing_status, submitted_at, edited_since_review, created_at, owner:profiles!spaces_owner_id_fkey(full_name), organizations(organization_name)",
      { count: "exact" },
    );
  if (filter === "review") query = query.or("listing_status.eq.pending_approval,and(listing_status.eq.published,edited_since_review.is.true)");
  else if (filter !== "all") query = query.eq("listing_status", filter);
  if (q) query = query.ilike("space_name", like(q));
  // Oldest submission first in the queue, newest first everywhere else.
  query = filter === "review" ? query.order("submitted_at", { ascending: true, nullsFirst: false }) : query.order("created_at", { ascending: false });
  const result = await query.order("id").range(...range(page));
  return { rows: must(result, "listings"), total: result.count ?? 0 };
}

export async function getAdminListing(spaceId: string) {
  const db = await createClient();
  const { data: space } = await db
    .from("spaces")
    .select(
      `${SPACE_COLUMNS}, space_photos(id, storage_path, display_order, created_at), space_women_features(*), organizations(id, organization_name, verification_status), owner:profiles!spaces_owner_id_fkey(id, full_name, email, phone)`,
    )
    .eq("id", spaceId)
    .maybeSingle()
    .throwOnError();
  if (!space) return null;
  const [review, location, reports, verifications, slots] = await Promise.all([
    getListingReview(spaceId),
    getSpaceLocation(spaceId),
    db.from("reports").select("id, category, status, created_at").eq("space_id", spaceId).order("created_at", { ascending: false }).limit(20),
    db.from("verification_requests").select("id, claim, status, submitted_at").eq("space_id", spaceId).order("created_at", { ascending: false }).limit(10),
    db.from("space_availability").select("id", { count: "exact", head: true }).eq("space_id", spaceId).throwOnError(),
  ]);
  const photos = [...space.space_photos].sort((a, b) => a.display_order - b.display_order || a.created_at.localeCompare(b.created_at));
  const women = (Array.isArray(space.space_women_features) ? space.space_women_features[0] : space.space_women_features) as SpaceWomenFeatures | null | undefined;
  return {
    space,
    photos,
    women: women ?? null,
    review,
    location,
    reports: must(reports, "reports"),
    verifications: must(verifications, "verification requests"),
    slotCount: slots.count ?? 0,
  };
}

// Verification ----------------------------------------------------------------
export type VerificationFilter = "open" | "all" | Exclude<VerificationRequestStatus, "draft">;

export async function getAdminVerifications({ filter, page }: { filter: VerificationFilter; page: number }) {
  const db = await createClient();
  let query = db
    .from("verification_requests")
    .select("id, claim, status, submitted_at, decided_at, valid_until, spaces(id, space_name, city)", { count: "exact" })
    .neq("status", "draft");
  if (filter === "open") query = query.in("status", ["pending", "under_review"]);
  else if (filter !== "all") query = query.eq("status", filter);
  const result = await query.order("submitted_at", { ascending: filter === "open" }).order("id").range(...range(page));
  return { rows: must(result, "verification requests"), total: result.count ?? 0 };
}

// Reports ---------------------------------------------------------------------
export async function getAdminReports({ status, category, page }: { status: "open" | "all" | ReportStatus; category: ReportCategory | null; page: number }) {
  const db = await createClient();
  let query = db.from("reports").select("id, category, status, description, created_at, spaces(space_name), booking_id", { count: "exact" });
  if (status === "open") query = query.in("status", ["submitted", "under_review"]);
  else if (status !== "all") query = query.eq("status", status);
  if (category) query = query.eq("category", category);
  const result = await query.order("created_at", { ascending: false }).order("id").range(...range(page));
  return { rows: must(result, "reports"), total: result.count ?? 0 };
}

export async function getAdminReport(reportId: string) {
  const db = await createClient();
  const { data: report } = await db
    .from("reports")
    .select(
      "*, reporter:profiles!reports_reporter_id_fkey(id, full_name, email), spaces(id, space_name, city, listing_status), bookings(id, booking_date, start_time, end_time, status, requester:profiles!bookings_requester_id_fkey(id, full_name))",
    )
    .eq("id", reportId)
    .maybeSingle()
    .throwOnError();
  if (!report) return null;
  const notes = await db
    .from("report_notes")
    .select("id, body, created_at, author:profiles!report_notes_author_id_fkey(full_name)")
    .eq("report_id", reportId)
    .order("created_at");
  return { report, notes: must(notes, "notes") };
}

// Users -----------------------------------------------------------------------
export async function searchUsers({ q, role, restricted, page }: { q: string; role: AppRole | null; restricted: boolean; page: number }) {
  const db = await createClient();
  const rows = must(
    await db.rpc("admin_search_users", {
      p_query: q || undefined,
      p_role: role ?? undefined,
      p_restricted: restricted || undefined,
      p_limit: ADMIN_PAGE_SIZE,
      p_offset: (page - 1) * ADMIN_PAGE_SIZE,
    }),
    "users",
  );
  return { rows, total: Number(rows[0]?.total_count ?? 0) };
}

export async function getAdminUserDetail(userId: string) {
  const db = await createClient();
  const { data: profile } = await db.from("profiles").select("id, full_name, email, phone, general_location, created_at").eq("id", userId).maybeSingle().throwOnError();
  if (!profile) return null;
  const [roles, restriction, memberships, spaces, bookings, reports] = await Promise.all([
    db.from("user_roles").select("role").eq("user_id", userId),
    db.from("account_restrictions").select("reason, created_at").eq("user_id", userId).maybeSingle().throwOnError(),
    db.from("organization_members").select("membership_role, organizations(id, organization_name)").eq("user_id", userId),
    db.from("spaces").select("id, space_name, listing_status").eq("owner_id", userId).order("created_at", { ascending: false }).limit(20),
    db
      .from("bookings")
      .select("id, booking_date, status, spaces(id, space_name)", { count: "exact" })
      .eq("requester_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
    db.from("reports").select("id, category, status, created_at").eq("reporter_id", userId).order("created_at", { ascending: false }).limit(10),
  ]);
  return {
    profile,
    roles: must(roles, "roles").map((r) => r.role),
    restriction: restriction.data,
    memberships: must(memberships, "organisations"),
    spaces: must(spaces, "listings"),
    bookings: must(bookings, "bookings"),
    bookingCount: bookings.count ?? 0,
    reports: must(reports, "reports"),
  };
}

// Organisations ---------------------------------------------------------------
/** Ids rather than PostgREST `count`: counting needs table-wide access, and the private address columns of `spaces` are not readable. */
export async function getAdminOrganizations({ q, status, page }: { q: string; status: VerificationStatus | null; page: number }) {
  const db = await createClient();
  let query = db
    .from("organizations")
    .select("id, organization_name, organization_type, verification_status, location, created_at, spaces(id), organization_members(id)", { count: "exact" });
  if (q) query = query.ilike("organization_name", like(q));
  if (status) query = query.eq("verification_status", status);
  const result = await query.order("created_at", { ascending: false }).order("id").range(...range(page));
  return { rows: must(result, "organisations"), total: result.count ?? 0 };
}

export async function getAdminOrganization(organizationId: string) {
  const db = await createClient();
  const { data: organization } = await db.from("organizations").select("*").eq("id", organizationId).maybeSingle().throwOnError();
  if (!organization) return null;
  const [members, spaces] = await Promise.all([
    db.from("organization_members").select("id, membership_role, profile:profiles!organization_members_user_id_fkey(id, full_name, email)").eq("organization_id", organizationId),
    db.from("spaces").select("id, space_name, city, listing_status").eq("organization_id", organizationId).order("created_at", { ascending: false }),
  ]);
  return { organization, members: must(members, "members"), spaces: must(spaces, "spaces") };
}

// Audit -----------------------------------------------------------------------
export async function getAuditLog({ entityType, entityId, page = 1 }: { entityType?: string; entityId?: string; page?: number }) {
  const db = await createClient();
  let query = db.from("admin_audit_logs").select("*", { count: "exact" });
  if (entityType) query = query.eq("entity_type", entityType);
  if (entityId) query = query.eq("entity_id", entityId);
  const result = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).range(...range(page));
  return { rows: must(result, "the audit log"), total: result.count ?? 0 };
}
export type AuditEntry = Awaited<ReturnType<typeof getAuditLog>>["rows"][number];
