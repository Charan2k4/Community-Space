import "server-only";
import { createClient } from "@/lib/supabase/server";

/** The signed-in person's own reports. Filtered explicitly because RLS also lets administrators read all. */
export async function getMyReports(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .select("id, category, status, created_at, spaces(space_name)")
    .eq("reporter_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`Could not load your reports: ${error.message}`);
  return data ?? [];
}

export async function getMyReport(reportId: string, userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reports")
    .select("id, category, status, description, resolution, resolved_at, created_at, space_id, booking_id, spaces(id, space_name, listing_status), bookings(booking_date, start_time, end_time)")
    .eq("id", reportId)
    .eq("reporter_id", userId)
    .maybeSingle()
    .throwOnError();
  return data;
}

/** What a new report is about, or null when the person may not see it. */
export async function getReportSubject(spaceId: string | null, bookingId: string | null) {
  const supabase = await createClient();
  if (bookingId) {
    const { data } = await supabase.from("bookings").select("id, booking_date, start_time, end_time, spaces(id, space_name)").eq("id", bookingId).maybeSingle().throwOnError();
    return data?.spaces ? { spaceId: data.spaces.id, spaceName: data.spaces.space_name, booking: data } : null;
  }
  if (!spaceId) return null;
  const { data } = await supabase.from("spaces").select("id, space_name").eq("id", spaceId).maybeSingle().throwOnError();
  return data ? { spaceId: data.id, spaceName: data.space_name, booking: null } : null;
}
