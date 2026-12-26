import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getManagedSpaceIds, getSpaceLocation } from "@/features/spaces/queries";
import { MANAGER_ROLES } from "@/features/organizations/queries";
import type { SessionUser } from "@/lib/auth";
import type { BookingStatus } from "@/types/app";

const BOOKING_SPACE_FIELDS =
  "id, space_name, neighbourhood, city, timezone, capacity, owner_id, organization_id, listing_status, space_photos(storage_path, display_order)";

function coverOf(photos: { storage_path: string; display_order: number }[] | null | undefined) {
  return [...(photos ?? [])].sort((a, b) => a.display_order - b.display_order)[0]?.storage_path ?? null;
}

export async function getMyRequests(userId: string, status?: BookingStatus) {
  const supabase = await createClient();
  let query = supabase
    .from("bookings")
    .select(`*, spaces(${BOOKING_SPACE_FIELDS})`)
    .eq("requester_id", userId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (status) query = query.eq("status", status);
  const { data, error } = await query;
  if (error) throw new Error(`Could not load your requests: ${error.message}`);
  return (data ?? []).map((b) => ({ ...b, cover: coverOf(b.spaces?.space_photos) }));
}
export type MyRequest = Awaited<ReturnType<typeof getMyRequests>>[number];

export interface IncomingFilters {
  status?: BookingStatus;
  spaceId?: string;
  upcomingOnly?: boolean;
  today?: string;
}

/** Booking requests for every space the user manages. */
export async function getIncomingBookings(userId: string, filters: IncomingFilters = {}) {
  const spaceIds = await getManagedSpaceIds(userId);
  if (spaceIds.length === 0) return [];
  const ids = filters.spaceId ? spaceIds.filter((id) => id === filters.spaceId) : spaceIds;
  if (ids.length === 0) return [];

  const supabase = await createClient();
  let query = supabase
    .from("bookings")
    .select(
      `*, spaces(${BOOKING_SPACE_FIELDS}), requester:profiles!bookings_requester_id_fkey(full_name, email, phone), organizations(id, organization_name)`,
    )
    .in("space_id", ids)
    .limit(300);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.upcomingOnly && filters.today) query = query.gte("booking_date", filters.today);
  query = filters.upcomingOnly
    ? query.order("booking_date", { ascending: true }).order("start_time", { ascending: true })
    : query.order("created_at", { ascending: false });

  const { data, error } = await query;
  if (error) throw new Error(`Could not load booking requests: ${error.message}`);
  return (data ?? []).map((b) => ({ ...b, cover: coverOf(b.spaces?.space_photos) }));
}
export type IncomingBooking = Awaited<ReturnType<typeof getIncomingBookings>>[number];

/** One booking with the viewer's relationship to it (null if not visible). */
export async function getBookingDetail(bookingId: string, user: SessionUser) {
  const supabase = await createClient();
  const { data: booking } = await supabase
    .from("bookings")
    .select(
      `*, spaces(${BOOKING_SPACE_FIELDS}, owner:profiles!spaces_owner_id_fkey(full_name, email, phone)), requester:profiles!bookings_requester_id_fkey(full_name, email, phone), organizations(id, organization_name)`,
    )
    .eq("id", bookingId)
    .maybeSingle()
    .throwOnError();
  if (!booking) return null;

  let canManage = booking.spaces?.owner_id === user.id;
  if (!canManage && booking.spaces?.organization_id) {
    const { data: membership } = await supabase
      .from("organization_members")
      .select("membership_role")
      .eq("organization_id", booking.spaces.organization_id)
      .eq("user_id", user.id)
      .maybeSingle()
      .throwOnError();
    canManage = Boolean(membership && MANAGER_ROLES.includes(membership.membership_role));
  }

  // Other requests that overlap this one (for the owner's conflict warning).
  let conflicts: { id: string; status: BookingStatus; start_time: string; end_time: string }[] = [];
  if (canManage && booking.status === "pending") {
    const { data } = await supabase
      .from("bookings")
      .select("id, status, start_time, end_time")
      .eq("space_id", booking.space_id)
      .eq("booking_date", booking.booking_date)
      .in("status", ["pending", "accepted"])
      .neq("id", booking.id)
      .lt("start_time", booking.end_time)
      .gt("end_time", booking.start_time)
      .throwOnError();
    conflicts = data ?? [];
  }

  const isRequester = booking.requester_id === user.id;
  // The database decides who may see the exact address (managers, or the
  // requester once accepted); only ask when it can succeed.
  const location =
    booking.spaces && (canManage || (isRequester && booking.status === "accepted"))
      ? await getSpaceLocation(booking.spaces.id)
      : null;

  return {
    booking,
    isRequester,
    canManage,
    conflicts,
    location,
    cover: coverOf(booking.spaces?.space_photos),
  };
}

export async function getRequestCounts(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("bookings").select("status").eq("requester_id", userId).throwOnError();
  const counts: Record<BookingStatus, number> = { pending: 0, accepted: 0, rejected: 0, cancelled: 0 };
  for (const row of data ?? []) counts[row.status]++;
  return counts;
}

/** Number of pending requests awaiting this user's decision (for nav badges). */
export async function getPendingDecisionCount(userId: string): Promise<number> {
  const ids = await getManagedSpaceIds(userId);
  if (ids.length === 0) return 0;
  const supabase = await createClient();
  const { count } = await supabase
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .in("space_id", ids)
    .eq("status", "pending");
  return count ?? 0;
}
