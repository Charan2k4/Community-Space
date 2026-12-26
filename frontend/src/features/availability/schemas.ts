import { z } from "zod";
import { dateSchema, optionalText, timeSchema, toMinutes } from "@/schemas/common";

const timeRange = z
  .object({ start: timeSchema, end: timeSchema })
  .refine((r) => toMinutes(r.end) > toMinutes(r.start), {
    path: ["end"],
    message: "End time must be after start time.",
  });

export const MAX_SLOT_RANGE_DAYS = 92;

export const addSlotsSchema = z
  .object({
    spaceId: z.uuid(),
    startDate: dateSchema,
    endDate: dateSchema,
    weekdays: z.array(z.number().int().min(0).max(6)).min(1, "Choose at least one day of the week."),
    ranges: z.array(timeRange).min(1, "Add at least one time slot.").max(6, "Add at most 6 time slots per day."),
  })
  .refine((v) => v.endDate >= v.startDate, { path: ["endDate"], message: "The end date must be on or after the start date." })
  .refine(
    (v) => (Date.parse(v.endDate) - Date.parse(v.startDate)) / 86_400_000 <= MAX_SLOT_RANGE_DAYS,
    { path: ["endDate"], message: `Add availability for at most ${MAX_SLOT_RANGE_DAYS} days at a time.` },
  );
export type AddSlotsInput = z.infer<typeof addSlotsSchema>;

export const slotTimesSchema = z
  .object({ slotId: z.uuid(), start: timeSchema, end: timeSchema })
  .refine((r) => toMinutes(r.end) > toMinutes(r.start), { path: ["end"], message: "End time must be after start time." });

export const blockSchema = z
  .object({
    spaceId: z.uuid(),
    date: dateSchema,
    wholeDay: z.boolean(),
    start: timeSchema.or(z.literal("")),
    end: timeSchema.or(z.literal("")),
    reason: optionalText(300),
  })
  .superRefine((v, ctx) => {
    if (!v.wholeDay) {
      if (!v.start) ctx.addIssue({ code: "custom", path: ["start"], message: "Choose a start time." });
      if (!v.end) ctx.addIssue({ code: "custom", path: ["end"], message: "Choose an end time." });
      if (v.start && v.end && toMinutes(v.end) <= toMinutes(v.start)) {
        ctx.addIssue({ code: "custom", path: ["end"], message: "End time must be after start time." });
      }
    }
  });
export type BlockInput = z.infer<typeof blockSchema>;

/** Expand a date range + weekdays into concrete dates (yyyy-MM-dd), UTC-safe. */
export function expandDates(startDate: string, endDate: string, weekdays: number[]): string[] {
  const out: string[] = [];
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  for (let d = start; d <= end; d = new Date(d.getTime() + 86_400_000)) {
    if (weekdays.includes(d.getUTCDay())) out.push(d.toISOString().slice(0, 10));
  }
  return out;
}
