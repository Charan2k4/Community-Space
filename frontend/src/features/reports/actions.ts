"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { fail, failFromZod, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { ROUTES } from "@/lib/navigation";
import { emptyToNull } from "@/schemas/common";
import { reportSchema } from "./schemas";

const idOrNull = (v: FormDataEntryValue | null) => emptyToNull(typeof v === "string" ? v : null);

export async function submitReport(formData: FormData): Promise<ActionResult<{ href: string }>> {
  if (!(await getSessionUser())) return fail("Please sign in to send a report.");
  const parsed = reportSchema.safeParse({
    category: formData.get("category"),
    description: formData.get("description"),
    spaceId: idOrNull(formData.get("spaceId")),
    bookingId: idOrNull(formData.get("bookingId")),
  });
  if (!parsed.success) return failFromZod(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_report", {
    p_category: v.category,
    p_description: v.description,
    p_space_id: v.spaceId ?? undefined,
    p_booking_id: v.bookingId ?? undefined,
  });
  if (error || !data) return fail(friendlyDbError(error, "We could not send your report."));
  revalidatePath(ROUTES.reports, "layout");
  revalidatePath(ROUTES.admin, "layout");
  return ok({ href: `${ROUTES.reports}/${data}` }, "Report sent. Only you and the platform team can see it.");
}
