import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export const NOTIFICATIONS_PAGE_SIZE = 20;

/** Unread notifications of the signed-in account (RLS returns only its own). Cached per request. */
export const getUnreadCount = cache(async (): Promise<number> => {
  const supabase = await createClient();
  const { count, error } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  if (error) console.error("[notifications]", error.message);
  return count ?? 0;
});

export async function getNotifications({ page = 1, unreadOnly = false }: { page?: number; unreadOnly?: boolean } = {}) {
  const supabase = await createClient();
  const from = (page - 1) * NOTIFICATIONS_PAGE_SIZE;
  let query = supabase
    .from("notifications")
    .select("id, type, title, message, entity_type, entity_id, audience, read_at, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + NOTIFICATIONS_PAGE_SIZE - 1);
  if (unreadOnly) query = query.is("read_at", null);
  const { data, count, error } = await query;
  if (error && error.code !== "PGRST103") throw new Error(`Could not load notifications: ${error.message}`);
  return { items: data ?? [], total: count ?? 0 };
}
