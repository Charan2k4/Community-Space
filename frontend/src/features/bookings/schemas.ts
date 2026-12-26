import { z } from "zod";
import { dateSchema, optionalText, timeSchema, toMinutes } from "@/schemas/common";
import { PURPOSES } from "@/features/spaces/schemas";

export const bookingRequestSchema = z
  .object({
    spaceId: z.uuid(),
    bookingDate: dateSchema,
    startTime: timeSchema,
    endTime: timeSchema,
    purpose: z.enum(PURPOSES, "Choose the purpose of your booking."),
    activityDescription: z
      .string()
      .trim()
      .min(10, "Describe the activity in at least 10 characters.")
      .max(2000),
    expectedAttendees: z
      .number("Enter the expected number of attendees.")
      .int("Use a whole number.")
      .min(1, "At least 1 attendee is required.")
      .max(100000),
    resourcesRequired: z.array(z.string().trim().min(1).max(80)).max(30),
    additionalNote: optionalText(1000),
    organizationId: z.uuid().nullable(),
  })
  .refine((v) => toMinutes(v.endTime) > toMinutes(v.startTime), {
    path: ["endTime"],
    message: "The end time must be after the start time.",
  })
  .refine((v) => toMinutes(v.endTime) - toMinutes(v.startTime) >= 15, {
    path: ["endTime"],
    message: "A booking must be at least 15 minutes long.",
  });
export type BookingRequestInput = z.infer<typeof bookingRequestSchema>;

export const decisionSchema = z.object({
  bookingId: z.uuid(),
  decision: z.enum(["accepted", "rejected"]),
  response: optionalText(1000),
});
export type DecisionInput = z.infer<typeof decisionSchema>;

export const cancelSchema = z.object({
  bookingId: z.uuid(),
  reason: optionalText(500),
});
export type CancelInput = z.infer<typeof cancelSchema>;

/** What actually happened. Attendance here, never expectedAttendees, feeds the community impact figures. */
export const outcomeSchema = z
  .object({
    bookingId: z.uuid(),
    tookPlace: z.boolean(),
    actualAttendees: z.number("Enter how many people attended.").int("Use a whole number.").min(1, "Enter how many people attended.").max(100000).nullable(),
    communityProgramme: z.boolean(),
  })
  .refine((v) => !v.tookPlace || v.actualAttendees !== null, { path: ["actualAttendees"], message: "Enter how many people attended." });
