import { z } from "zod";
import { REPORT_CATEGORY_LABELS } from "@/lib/constants";
import { optionalText } from "@/schemas/common";
import type { ReportCategory } from "@/types/app";

export const REPORT_CATEGORIES = Object.keys(REPORT_CATEGORY_LABELS) as [ReportCategory, ...ReportCategory[]];
export const REPORT_STATUSES = ["submitted", "under_review", "resolved", "dismissed"] as const;

export const reportSchema = z.object({
  category: z.enum(REPORT_CATEGORIES, "Choose what the problem is."),
  description: z.string().trim().min(20, "Describe the problem in at least 20 characters.").max(3000),
  spaceId: z.uuid().nullable(),
  bookingId: z.uuid().nullable(),
});

export const reportUpdateSchema = z.object({
  reportId: z.uuid(),
  status: z.enum(REPORT_STATUSES),
  resolution: optionalText(2000),
  note: optionalText(2000),
  providerMessage: optionalText(500),
});
