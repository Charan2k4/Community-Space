import { z } from "zod";
import { CATEGORIES, PURPOSES } from "@/features/spaces/schemas";
import { PRICING_UNIT_LABELS } from "@/lib/constants";
import { optionalText } from "@/schemas/common";
import type { PricingUnit } from "@/types/app";

export const LISTING_DECISIONS = ["approved", "changes_requested", "rejected"] as const;
export const ORGANIZATION_DECISIONS = ["verified", "rejected", "unverified"] as const;
export const PRICING_UNITS = Object.keys(PRICING_UNIT_LABELS) as [PricingUnit, ...PricingUnit[]];

const needsReason = "Give the reason for this decision.";

export const listingDecisionSchema = z
  .object({ spaceId: z.uuid(), decision: z.enum(LISTING_DECISIONS, "Choose a decision."), comments: optionalText(2000) })
  .refine((v) => v.decision === "approved" || v.comments !== "", { path: ["comments"], message: needsReason });

export const organizationDecisionSchema = z
  .object({ organizationId: z.uuid(), decision: z.enum(ORGANIZATION_DECISIONS, "Choose a decision."), comments: optionalText(2000) })
  .refine((v) => v.decision === "verified" || v.comments !== "", { path: ["comments"], message: needsReason });

export const revokeVerificationSchema = z.object({
  spaceId: z.uuid(),
  reason: z.string().trim().min(5, "Give a reason for removing the verification.").max(1000),
});

export const restrictionSchema = z
  .object({ userId: z.uuid(), restricted: z.boolean(), reason: optionalText(1000) })
  .refine((v) => !v.restricted || v.reason.length >= 5, { path: ["reason"], message: "Give a reason of at least 5 characters." });

export const affordabilitySchema = z.partialRecord(
  z.enum(PRICING_UNITS),
  z.coerce.number({ error: "Enter an amount for every unit." }).positive("Amounts must be above zero.").max(10_000_000),
);

export const taxonomySchema = z.object({ categories: z.array(z.enum(CATEGORIES)), purposes: z.array(z.enum(PURPOSES)) });

export const checklistItemSchema = z.object({
  /** Empty for a new item: the key is then made from the title. */
  key: z.string().regex(/^([a-z][a-z0-9_]{2,60})?$/),
  title: z.string().trim().min(3, "Give the item a title.").max(120),
  guidance: optionalText(600),
  claim: z.enum(["", "women_friendly", "women_only"]).transform((v) => v || null),
  isRequired: z.boolean(),
  allowNotApplicable: z.boolean(),
  evidenceRequired: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(10_000),
});

/** A stable database key from a title: "Fire exits (2)" becomes "fire_exits_2". */
export function checklistKey(title: string): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^[^a-z]+|_+$/g, "").slice(0, 50);
  return slug.length >= 3 ? slug : `item_${slug || "new"}`;
}
