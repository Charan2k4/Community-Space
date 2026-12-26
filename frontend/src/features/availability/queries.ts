import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ScheduleEntry } from "@/types/app";

/** Availability, blocked periods and upcoming accepted or pending bookings for the manager view. */
export async function getAvailabilityForManager(spaceId: string, fromDate: string) {
  const supabase = await createClient();
  const [slots, blocks, bookings] = await Promise.all([
    supabase
      .from("space_availability")
      .select("id, available_date, start_time, end_time, is_available")
      .eq("space_id", spaceId)
      .gte("available_date", fromDate)
      .order("available_date")
      .order("start_time")
      .limit(1000),
    supabase
      .from("space_unavailable_periods")
      .select("id, unavailable_date, start_time, end_time, reason")
      .eq("space_id", spaceId)
      .gte("unavailable_date", fromDate)
      .order("unavailable_date")
      .order("start_time", { nullsFirst: true }),
    supabase
      .from("bookings")
      .select("id, status, booking_date, start_time, end_time, expected_attendees, purpose, requester:profiles!bookings_requester_id_fkey(full_name)")
      .eq("space_id", spaceId)
      .in("status", ["accepted", "pending"])
      .gte("booking_date", fromDate)
      .order("booking_date")
      .order("start_time"),
  ]);
  for (const r of [slots, blocks, bookings]) {
    if (r.error) throw new Error(`Could not load availability: ${r.error.message}`);
  }
  return { slots: slots.data ?? [], blocks: blocks.data ?? [], bookings: bookings.data ?? [] };
}

/** Public schedule (available / blocked / booked) without personal details. */
export async function getPublicSchedule(spaceId: string, from: string, to: string): Promise<ScheduleEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_space_schedule", { p_space_id: spaceId, p_from: from, p_to: to });
  // Never an empty list: that would tell people the space has no open times.
  if (error) throw new Error(`Could not load the calendar: ${error.message}`);
  return data ?? [];
}
