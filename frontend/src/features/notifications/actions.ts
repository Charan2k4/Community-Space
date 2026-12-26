"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { ROUTES } from "@/lib/navigation";
import { isUuid } from "@/schemas/common";
import { notificationHref } from "./links";

/** Marks one notification as read and opens what it is about. A plain form post, so it works without JavaScript. */
export async function openNotification(formData: FormData) {
  if (!(await getSessionUser())) redirect(ROUTES.login);
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) redirect(ROUTES.notifications);
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("entity_type, entity_id, audience, read_at").eq("id", id).maybeSingle();
  if (!data) redirect(ROUTES.notifications);
  if (!data.read_at) await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/", "layout");
  redirect(notificationHref(data));
}

export async function markNotificationRead(formData: FormData) {
  if (!(await getSessionUser())) redirect(ROUTES.login);
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null);
  if (error) console.error("[notifications]", error.message);
  revalidatePath("/", "layout");
}

export async function markAllNotificationsRead() {
  const user = await getSessionUser();
  if (!user) redirect(ROUTES.login);
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);
  if (error) console.error("[notifications]", error.message);
  revalidatePath("/", "layout");
}
