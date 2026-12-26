import "server-only";
import { createClient } from "@/lib/supabase/server";

const REQUEST_COLUMNS =
  "id, space_id, claim, status, provider_note, declared_snapshot, submitted_at, decision_comments, missing_requirements, decided_at, valid_until, created_at, updated_at";

export async function getChecklist({ includeInactive = false } = {}) {
  const supabase = await createClient();
  let query = supabase.from("verification_checklist_items").select("*").order("sort_order").order("key");
  if (!includeInactive) query = query.eq("is_active", true);
  const { data, error } = await query;
  if (error) throw new Error(`Could not load the checklist: ${error.message}`);
  return data ?? [];
}
export type ChecklistItem = Awaited<ReturnType<typeof getChecklist>>[number];

/** Every request of a space, newest first (RLS: its managers and administrators). */
export async function getVerificationRequests(spaceId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("verification_requests")
    .select(REQUEST_COLUMNS)
    .eq("space_id", spaceId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load verification requests: ${error.message}`);
  return data ?? [];
}

export async function getVerificationRequest(requestId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("verification_requests")
    .select(`${REQUEST_COLUMNS}, spaces(id, space_name, neighbourhood, city, organizations(id, organization_name))`)
    .eq("id", requestId)
    .maybeSingle()
    .throwOnError();
  return data;
}

export async function getVerificationDetails(requestId: string) {
  const supabase = await createClient();
  const [responses, evidence, events] = await Promise.all([
    supabase.from("verification_responses").select("item_key, answer, details").eq("request_id", requestId),
    supabase
      .from("verification_evidence")
      .select("id, item_key, file_name, mime_type, size_bytes, created_at")
      .eq("request_id", requestId)
      .order("created_at"),
    supabase.from("verification_events").select("id, status, comments, by_admin, created_at").eq("request_id", requestId).order("id"),
  ]);
  for (const r of [responses, evidence, events]) if (r.error) throw new Error(`Could not load the request: ${r.error.message}`);
  return { responses: responses.data ?? [], evidence: evidence.data ?? [], events: events.data ?? [] };
}
export type VerificationDetails = Awaited<ReturnType<typeof getVerificationDetails>>;
