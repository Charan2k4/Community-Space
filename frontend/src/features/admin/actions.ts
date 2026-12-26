"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAdminUser } from "@/lib/auth";
import { fail, failFromZod, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { reportUpdateSchema } from "@/features/reports/schemas";
import { verificationDecisionSchema } from "@/features/verification/schemas";
import { CATEGORIES, PURPOSES } from "@/features/spaces/schemas";
import { isUuid } from "@/schemas/common";
import {
  affordabilitySchema,
  checklistItemSchema,
  checklistKey,
  listingDecisionSchema,
  organizationDecisionSchema,
  PRICING_UNITS,
  restrictionSchema,
  revokeVerificationSchema,
  taxonomySchema,
} from "./schemas";

/*
 * Administrator actions. Each one checks the role here for a friendly refusal,
 * and the database checks it again (require_admin or RLS), so calling an action
 * directly without the role changes nothing. The database also writes the audit
 * record and the notifications in the same transaction as the change.
 */

type Db = Awaited<ReturnType<typeof createClient>>;
type DbResult = { error: { code?: string; message?: string } | null };

const text = (formData: FormData, name: string) => String(formData.get(name) ?? "");

async function adminAction<S extends z.ZodType>(
  schema: S,
  input: unknown,
  run: (db: Db, values: z.output<S>) => PromiseLike<DbResult>,
  messages: { success: string; failure: string },
): Promise<ActionResult> {
  if (!(await getAdminUser())) return fail("Only administrators can do this.");
  const parsed = schema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { error } = await run(await createClient(), parsed.data);
  if (error) return fail(friendlyDbError(error, messages.failure));
  // Decisions change public pages, the provider's dashboard and the admin queues.
  revalidatePath("/", "layout");
  return ok(null, messages.success);
}

export async function reviewListing(formData: FormData): Promise<ActionResult> {
  return adminAction(
    listingDecisionSchema,
    { spaceId: text(formData, "spaceId"), decision: text(formData, "intent"), comments: text(formData, "comments") },
    (db, v) => db.rpc("review_listing", { p_space_id: v.spaceId, p_decision: v.decision, p_comments: v.comments || undefined }),
    { success: "Decision saved. The provider has been notified.", failure: "We could not save the decision." },
  );
}

export async function startVerificationReview(requestId: string): Promise<ActionResult> {
  if (!(await getAdminUser())) return fail("Only administrators can do this.");
  if (!isUuid(requestId)) return fail("Request not found.");
  const { error } = await (await createClient()).rpc("start_verification_review", { p_request_id: requestId });
  if (error) return fail(friendlyDbError(error, "We could not start the review."));
  revalidatePath("/admin", "layout");
  return ok(null, "Marked as under review.");
}

export async function decideVerification(formData: FormData): Promise<ActionResult> {
  return adminAction(
    verificationDecisionSchema,
    {
      requestId: text(formData, "requestId"),
      decision: text(formData, "intent"),
      comments: text(formData, "comments"),
      missing: formData.getAll("missing").map(String),
      validMonths: text(formData, "validMonths"),
    },
    (db, v) =>
      db.rpc("decide_verification_request", {
        p_request_id: v.requestId,
        p_decision: v.decision,
        p_comments: v.comments || undefined,
        p_missing: v.decision === "verified" ? [] : v.missing,
        p_valid_months: v.validMonths,
      }),
    { success: "Decision saved. The provider has been notified.", failure: "We could not save the decision." },
  );
}

export async function revokeVerification(formData: FormData): Promise<ActionResult> {
  return adminAction(
    revokeVerificationSchema,
    { spaceId: text(formData, "spaceId"), reason: text(formData, "reason") },
    (db, v) => db.rpc("revoke_verification", { p_space_id: v.spaceId, p_reason: v.reason }),
    { success: "The Platform Verified badge was removed.", failure: "We could not remove the verification." },
  );
}

export async function updateReport(formData: FormData): Promise<ActionResult> {
  return adminAction(
    reportUpdateSchema,
    {
      reportId: text(formData, "reportId"),
      status: text(formData, "status"),
      resolution: text(formData, "resolution"),
      note: text(formData, "note"),
      providerMessage: text(formData, "providerMessage"),
    },
    (db, v) =>
      db.rpc("update_report", {
        p_report_id: v.reportId,
        p_status: v.status,
        p_resolution: v.resolution || undefined,
        p_note: v.note || undefined,
        p_provider_message: v.providerMessage || undefined,
      }),
    { success: "Report updated.", failure: "We could not update the report." },
  );
}

export async function setAccountRestriction(formData: FormData): Promise<ActionResult> {
  const restricted = text(formData, "intent") === "restrict";
  return adminAction(
    restrictionSchema,
    { userId: text(formData, "userId"), restricted, reason: text(formData, "reason") },
    (db, v) => db.rpc("set_account_restriction", { p_user_id: v.userId, p_restricted: v.restricted, p_reason: v.reason || undefined }),
    { success: restricted ? "Account restricted." : "Account restored.", failure: "We could not change this account." },
  );
}

export async function reviewOrganization(formData: FormData): Promise<ActionResult> {
  return adminAction(
    organizationDecisionSchema,
    { organizationId: text(formData, "organizationId"), decision: text(formData, "intent"), comments: text(formData, "comments") },
    (db, v) => db.rpc("review_organization", { p_organization_id: v.organizationId, p_decision: v.decision, p_comments: v.comments || undefined }),
    { success: "Decision saved. The organisation has been notified.", failure: "We could not save the decision." },
  );
}

/** The form ticks what providers MAY choose; the setting stores what is switched off. */
export async function saveTaxonomy(formData: FormData): Promise<ActionResult> {
  const offeredCategories = formData.getAll("category");
  const offeredPurposes = formData.getAll("purpose");
  if (offeredCategories.length === 0 || offeredPurposes.length === 0) return fail("Keep at least one space type and one activity.");
  return adminAction(
    taxonomySchema,
    {
      categories: CATEGORIES.filter((c) => !offeredCategories.includes(c)),
      purposes: PURPOSES.filter((p) => !offeredPurposes.includes(p)),
    },
    (db, v) => updateSetting(db, "taxonomy", { disabled_categories: v.categories, disabled_purposes: v.purposes }),
    { success: "Space types and activities saved.", failure: "We could not save the settings." },
  );
}

export async function saveAffordability(formData: FormData): Promise<ActionResult> {
  return adminAction(
    affordabilitySchema,
    Object.fromEntries(PRICING_UNITS.map((unit) => [unit, text(formData, unit)])),
    (db, v) => updateSetting(db, "affordability", { currency: "INR", low_cost_max: v as Record<string, number> }),
    { success: "Low-cost limits saved.", failure: "We could not save the limits." },
  );
}

/** RLS turns a forbidden update into "0 rows", so an empty result is reported as an error. */
async function updateSetting(db: Db, key: string, value: Record<string, string | string[] | Record<string, number>>): Promise<DbResult> {
  const { data, error } = await db.from("platform_settings").update({ value }).eq("key", key).select("key");
  return { error: error ?? (data?.length ? null : { code: "42501", message: "You do not have permission to do that." }) };
}

export async function saveChecklistItem(formData: FormData): Promise<ActionResult> {
  const on = (name: string) => formData.get(name) !== null;
  return adminAction(
    checklistItemSchema,
    {
      key: text(formData, "key"),
      title: text(formData, "title"),
      guidance: text(formData, "guidance"),
      claim: text(formData, "claim"),
      isRequired: on("isRequired"),
      allowNotApplicable: on("allowNotApplicable"),
      evidenceRequired: on("evidenceRequired"),
      isActive: on("isActive"),
      sortOrder: text(formData, "sortOrder"),
    },
    async (db, v) => {
      const row = {
        title: v.title,
        guidance: v.guidance,
        claim: v.claim,
        is_required: v.isRequired,
        allow_not_applicable: v.allowNotApplicable,
        evidence_required: v.evidenceRequired,
        is_active: v.isActive,
        sort_order: v.sortOrder,
      };
      if (!v.key) return db.from("verification_checklist_items").insert({ key: checklistKey(v.title), ...row });
      const { data, error } = await db.from("verification_checklist_items").update(row).eq("key", v.key).select("key");
      return { error: error ?? (data?.length ? null : { code: "42501", message: "You do not have permission to do that." }) };
    },
    { success: "Checklist saved.", failure: "We could not save the checklist item." },
  );
}
