"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { fail, failFromZod, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { ROUTES } from "@/lib/navigation";
import { enquiryReplySchema, enquirySchema } from "./schemas";

export async function sendEnquiry(formData: FormData): Promise<ActionResult> {
  if (!(await getSessionUser())) return fail("Please sign in to ask a question.");
  const parsed = enquirySchema.safeParse({ spaceId: formData.get("spaceId"), message: formData.get("message") });
  if (!parsed.success) return failFromZod(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_enquiry", { p_space_id: parsed.data.spaceId, p_message: parsed.data.message });
  if (error) return fail(friendlyDbError(error, "We could not send your question."));
  revalidatePath(ROUTES.enquiries);
  return ok(null, "Question sent. The reply will appear under Enquiries.");
}

export async function replyToEnquiry(formData: FormData): Promise<ActionResult> {
  if (!(await getSessionUser())) return fail("Please sign in to continue.");
  const parsed = enquiryReplySchema.safeParse({ enquiryId: formData.get("enquiryId"), reply: formData.get("reply") });
  if (!parsed.success) return failFromZod(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.rpc("reply_to_enquiry", { p_enquiry_id: parsed.data.enquiryId, p_reply: parsed.data.reply });
  if (error) return fail(friendlyDbError(error, "We could not send your reply."));
  revalidatePath(ROUTES.enquiries);
  return ok(null, "Reply sent.");
}
