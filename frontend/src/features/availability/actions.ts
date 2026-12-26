"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { fail, failFromZod, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { emptyToNull, toMinutes } from "@/schemas/common";
import { addSlotsSchema, blockSchema, expandDates, slotTimesSchema, type AddSlotsInput, type BlockInput } from "./schemas";

const MAX_SLOTS_PER_REQUEST = 400;

function revalidateAvailability(spaceId: string) {
  revalidatePath(`/dashboard/spaces/${spaceId}/availability`);
  revalidatePath(`/spaces/${spaceId}`);
}

/**
 * Adds slots for every chosen weekday in a date range. Slots that would overlap
 * an existing slot are skipped (and reported) instead of failing the batch.
 */
export async function addAvailabilitySlots(
  input: AddSlotsInput,
): Promise<ActionResult<{ added: number; skipped: number }>> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = addSlotsSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { spaceId, startDate, endDate, weekdays, ranges } = parsed.data;

  const dates = expandDates(startDate, endDate, weekdays);
  if (dates.length === 0) return fail("None of the chosen weekdays fall within that date range.");

  // Ranges entered for the same day must not overlap each other.
  const sorted = [...ranges].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  for (let i = 1; i < sorted.length; i++) {
    if (toMinutes(sorted[i].start) < toMinutes(sorted[i - 1].end)) {
      return fail("The time slots you entered overlap each other.");
    }
  }

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("space_availability")
    .select("available_date, start_time, end_time")
    .eq("space_id", spaceId)
    .gte("available_date", startDate)
    .lte("available_date", endDate);
  if (readError) return fail(friendlyDbError(readError));

  const rows: { space_id: string; available_date: string; start_time: string; end_time: string }[] = [];
  let skipped = 0;
  for (const date of dates) {
    for (const r of sorted) {
      const s = toMinutes(r.start);
      const e = toMinutes(r.end);
      const clash = (existing ?? []).some(
        (x) => x.available_date === date && s < toMinutes(x.end_time) && toMinutes(x.start_time) < e,
      );
      if (clash) skipped++;
      else rows.push({ space_id: spaceId, available_date: date, start_time: r.start, end_time: r.end });
    }
  }
  if (rows.length > MAX_SLOTS_PER_REQUEST) {
    return fail(`That would create ${rows.length} slots. Please add at most ${MAX_SLOTS_PER_REQUEST} at a time.`);
  }
  if (rows.length === 0) return ok({ added: 0, skipped }, "All of those slots already exist.");

  const { error } = await supabase.from("space_availability").insert(rows);
  if (error) return fail(friendlyDbError(error, "We could not add those slots."));

  revalidateAvailability(spaceId);
  return ok(
    { added: rows.length, skipped },
    `Added ${rows.length} slot${rows.length === 1 ? "" : "s"}${skipped ? ` (${skipped} skipped because they overlap existing slots)` : ""}.`,
  );
}

export async function setSlotAvailable(slotId: string, isAvailable: boolean): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  if (!z.uuid().safeParse(slotId).success) return fail("Slot not found.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("space_availability")
    .update({ is_available: isAvailable })
    .eq("id", slotId)
    .select("space_id");
  if (error) return fail(friendlyDbError(error, "We could not update that slot."));
  if (!data?.length) return fail("You are not allowed to change that slot.");

  revalidateAvailability(data[0].space_id);
  return ok(null, isAvailable ? "Slot reopened." : "Slot closed.");
}

/** Changes the hours of one slot. The database refuses it when an accepted booking would lose its cover. */
export async function updateSlotTimes(input: { slotId: string; start: string; end: string }): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = slotTimesSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const v = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("space_availability")
    .update({ start_time: v.start, end_time: v.end })
    .eq("id", v.slotId)
    .select("space_id");
  if (error) return fail(friendlyDbError(error, "We could not change that slot."));
  if (!data?.length) return fail("You are not allowed to change that slot.");

  revalidateAvailability(data[0].space_id);
  return ok(null, "Slot updated.");
}

export async function deleteAvailabilitySlot(slotId: string): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  if (!z.uuid().safeParse(slotId).success) return fail("Slot not found.");

  const supabase = await createClient();
  const { data, error } = await supabase.from("space_availability").delete().eq("id", slotId).select("space_id");
  if (error) return fail(friendlyDbError(error, "We could not remove that slot."));
  if (!data?.length) return fail("You are not allowed to remove that slot.");

  revalidateAvailability(data[0].space_id);
  return ok(null, "Slot removed.");
}

export async function addBlockedPeriod(input: BlockInput): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = blockSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const v = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("space_unavailable_periods").insert({
    space_id: v.spaceId,
    unavailable_date: v.date,
    start_time: v.wholeDay ? null : v.start,
    end_time: v.wholeDay ? null : v.end,
    reason: emptyToNull(v.reason),
  });
  if (error) return fail(friendlyDbError(error, "We could not block that time."));

  revalidateAvailability(v.spaceId);
  return ok(null, v.wholeDay ? "Day blocked." : "Time blocked.");
}

export async function deleteBlockedPeriod(blockId: string): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  if (!z.uuid().safeParse(blockId).success) return fail("Blocked period not found.");

  const supabase = await createClient();
  const { data, error } = await supabase.from("space_unavailable_periods").delete().eq("id", blockId).select("space_id");
  if (error) return fail(friendlyDbError(error, "We could not remove that blocked period."));
  if (!data?.length) return fail("You are not allowed to change that blocked period.");

  revalidateAvailability(data[0].space_id);
  return ok(null, "Blocked period removed.");
}
