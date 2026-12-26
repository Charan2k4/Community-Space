import "server-only";
import { createClient } from "@/lib/supabase/server";

const COLUMNS = "id, space_id, message, reply, replied_at, created_at, spaces(id, space_name, listing_status)";

export async function getSentEnquiries(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("space_enquiries").select(COLUMNS).eq("sender_id", userId).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(`Could not load enquiries: ${error.message}`);
  return (data ?? []).map((e) => ({ ...e, sender: null as string | null }));
}

/** Questions about spaces this person manages (RLS already limits rows to senders and managers). */
export async function getReceivedEnquiries(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("space_enquiries").select(COLUMNS).neq("sender_id", userId).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(`Could not load enquiries: ${error.message}`);
  const rows = data ?? [];
  if (rows.length === 0) return [];
  const { data: senders } = await supabase.rpc("get_enquiry_senders", { p_enquiry_ids: rows.map((r) => r.id) });
  const names = new Map((senders ?? []).map((s) => [s.enquiry_id, s.full_name]));
  return rows.map((e) => ({ ...e, sender: names.get(e.id) || "A community member" }));
}
