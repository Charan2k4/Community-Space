"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { fail, failFromZod, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { emptyToNull } from "@/schemas/common";
import {
  bookingRequestSchema,
  cancelSchema,
  decisionSchema,
  outcomeSchema,
  type BookingRequestInput,
  type CancelInput,
  type DecisionInput,
} from "./schemas";

function revalidateBookings(spaceId?: string, bookingId?: string) {
  revalidatePath("/dashboard", "layout");
  if (spaceId) revalidatePath(`/spaces/${spaceId}`);
  if (bookingId) {
    revalidatePath(`/dashboard/requests/${bookingId}`);
    revalidatePath(`/dashboard/bookings/${bookingId}`);
  }
}

/**
 * Submits a booking request. The database trigger validates availability,
 * blocked periods, accepted bookings, capacity, resources and dates, and always
 * stores the request as Pending.
 */
export async function requestBooking(input: BookingRequestInput): Promise<ActionResult<{ id: string }>> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to request a booking.");
  const parsed = bookingRequestSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const v = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .insert({
      space_id: v.spaceId,
      requester_id: user.id,
      organization_id: v.organizationId,
      booking_date: v.bookingDate,
      start_time: v.startTime,
      end_time: v.endTime,
      purpose: v.purpose,
      activity_description: v.activityDescription,
      expected_attendees: v.expectedAttendees,
      resources_required: v.resourcesRequired,
      additional_note: emptyToNull(v.additionalNote),
    })
    .select("id")
    .single();
  if (error || !data) return fail(friendlyDbError(error, "We could not send your request. Please try again."));

  revalidateBookings(v.spaceId, data.id);
  return ok({ id: data.id }, "Request sent! The provider will review it soon.");
}

/** Accept or reject (space owner / authorized organization manager only). */
export async function decideBooking(input: DecisionInput): Promise<ActionResult<{ status: string }>> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("decide_booking", {
      p_booking_id: parsed.data.bookingId,
      p_decision: parsed.data.decision,
      p_response: parsed.data.response || undefined,
    });
  if (error || !data) return fail(friendlyDbError(error, "We could not record your decision."));

  revalidateBookings(data.space_id, data.id);
  return ok(
    { status: data.status },
    data.status === "accepted" ? "Booking accepted. The time slot is now reserved." : "Request rejected.",
  );
}

/** Cancel (requester: pending/accepted; manager: accepted with a reason). */
export async function cancelBooking(input: CancelInput): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("cancel_booking", { p_booking_id: parsed.data.bookingId, p_reason: parsed.data.reason || undefined });
  if (error || !data) return fail(friendlyDbError(error, "We could not cancel this booking."));

  revalidateBookings(data.space_id, data.id);
  return ok(null, "Booking cancelled. The time slot has been released.");
}

/** Records whether a finished booking took place and how many people came. */
export async function recordOutcome(formData: FormData): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const tookPlace = formData.get("tookPlace") === "yes";
  const raw = String(formData.get("actualAttendees") ?? "").trim();
  const parsed = outcomeSchema.safeParse({
    bookingId: formData.get("bookingId"),
    tookPlace,
    actualAttendees: tookPlace && raw !== "" ? Number(raw) : null,
    communityProgramme: tookPlace && formData.get("communityProgramme") === "on",
  });
  if (!parsed.success) return failFromZod(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_booking_outcome", {
    p_booking_id: v.bookingId,
    p_took_place: v.tookPlace,
    p_actual_attendees: v.actualAttendees ?? undefined,
    p_community_programme: v.communityProgramme,
  });
  if (error) return fail(friendlyDbError(error, "We could not save the attendance."));
  revalidateBookings(undefined, v.bookingId);
  revalidatePath("/");
  return ok(null, "Attendance recorded.");
}
