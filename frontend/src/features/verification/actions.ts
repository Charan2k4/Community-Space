"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { fail, failFromZod, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { ROUTES } from "@/lib/navigation";
import { VERIFICATION_EVIDENCE_BUCKET } from "@/lib/supabase/storage";
import { isUuid } from "@/schemas/common";
import { answersFromFormData, evidenceSchema, startVerificationSchema, verificationAnswersSchema, type EvidenceInput } from "./schemas";

const SIGN_IN = "Please sign in to continue.";

function revalidateVerification() {
  revalidatePath(ROUTES.mySpaces, "layout");
  revalidatePath(ROUTES.admin, "layout");
}

export async function startVerification(formData: FormData): Promise<ActionResult> {
  if (!(await getSessionUser())) return fail(SIGN_IN);
  const parsed = startVerificationSchema.safeParse({ spaceId: formData.get("spaceId"), claim: formData.get("claim") });
  if (!parsed.success) return failFromZod(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.rpc("start_verification_request", { p_space_id: parsed.data.spaceId, p_claim: parsed.data.claim });
  if (error) return fail(friendlyDbError(error, "We could not start the request."));
  revalidateVerification();
  return ok(null, "Checklist started. You can save it and come back later.");
}

/** Saves the checklist; with intent "submit" it is then sent to the platform team. */
export async function saveVerification(formData: FormData): Promise<ActionResult> {
  if (!(await getSessionUser())) return fail(SIGN_IN);
  const parsed = verificationAnswersSchema.safeParse({
    requestId: formData.get("requestId"),
    note: String(formData.get("note") ?? ""),
    answers: answersFromFormData(formData),
  });
  if (!parsed.success) return failFromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_verification_answers", {
    p_request_id: parsed.data.requestId,
    p_answers: parsed.data.answers,
    p_note: parsed.data.note,
  });
  if (error) return fail(friendlyDbError(error, "We could not save the checklist."));
  if (formData.get("intent") === "submit") {
    const { error: submitError } = await supabase.rpc("submit_verification_request", { p_request_id: parsed.data.requestId });
    if (submitError) {
      revalidateVerification();
      return fail(`Your answers are saved. ${friendlyDbError(submitError, "The request could not be submitted.")}`);
    }
    revalidateVerification();
    return ok(null, "Submitted. The platform team will review it.");
  }
  revalidateVerification();
  return ok(null, "Checklist saved.");
}

export async function withdrawVerification(requestId: string): Promise<ActionResult> {
  if (!(await getSessionUser())) return fail(SIGN_IN);
  if (!isUuid(requestId)) return fail("Request not found.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_verification_request", { p_request_id: requestId });
  if (error) return fail(friendlyDbError(error, "We could not withdraw the request."));
  revalidateVerification();
  return ok(null, "Request withdrawn.");
}

/** Records a file the browser has already uploaded to the private evidence bucket. */
export async function addEvidence(input: EvidenceInput): Promise<ActionResult> {
  if (!(await getSessionUser())) return fail(SIGN_IN);
  const parsed = evidenceSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("verification_evidence").insert({
    request_id: v.requestId,
    item_key: v.itemKey,
    storage_path: v.storagePath,
    file_name: v.fileName,
    mime_type: v.mimeType,
    size_bytes: v.sizeBytes,
  });
  if (error) {
    // Do not leave a file behind that nothing refers to.
    await supabase.storage.from(VERIFICATION_EVIDENCE_BUCKET).remove([v.storagePath]);
    return fail(friendlyDbError(error, "We could not save that file."));
  }
  revalidateVerification();
  return ok(null, "File added.");
}

export async function removeEvidence(evidenceId: string): Promise<ActionResult> {
  if (!(await getSessionUser())) return fail(SIGN_IN);
  if (!isUuid(evidenceId)) return fail("File not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("verification_evidence").delete().eq("id", evidenceId).select("storage_path");
  if (error) return fail(friendlyDbError(error, "We could not remove that file."));
  if (!data?.length) return fail("This file can no longer be removed.");
  const { error: storageError } = await supabase.storage.from(VERIFICATION_EVIDENCE_BUCKET).remove([data[0].storage_path]);
  if (storageError) console.error("[evidence] storage cleanup failed", storageError.message);
  revalidateVerification();
  return ok(null, "File removed.");
}
