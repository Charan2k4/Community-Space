"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { fail, failFromZod, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { emptyToNull } from "@/schemas/common";
import { PROFILE_PHOTOS_BUCKET } from "@/lib/supabase/storage";
import { addRoleSchema, profileSchema, type ProfileInput } from "./schemas";

export async function updateProfile(input: ProfileInput): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: emptyToNull(parsed.data.phone),
      general_location: emptyToNull(parsed.data.generalLocation),
    })
    .eq("id", user.id);
  if (error) return fail(friendlyDbError(error, "We could not save your profile."));

  revalidatePath("/", "layout");
  return ok(null, "Profile saved.");
}

/** Adds the owner or organization representative capability to this account. */
export async function addMyRole(role: unknown): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = addRoleSchema.safeParse({ role });
  if (!parsed.success) return fail("That capability cannot be added.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_my_role", { p_role: parsed.data.role });
  if (error) return fail(friendlyDbError(error, "We could not update your account."));

  revalidatePath("/", "layout");
  return ok(null, "Your account has been updated.");
}

/**
 * Saves the path of a profile photo the browser already uploaded to
 * profile-photos/{userId}/..., and removes the previous file.
 * Pass null to remove the photo.
 */
export async function setProfilePhoto(storagePath: string | null): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  if (storagePath !== null && (!storagePath.startsWith(`${user.id}/`) || storagePath.length > 300)) {
    return fail("Invalid photo.");
  }

  const supabase = await createClient();
  const previous = user.profilePhoto;
  const { error } = await supabase.from("profiles").update({ profile_photo: storagePath }).eq("id", user.id);
  if (error) return fail(friendlyDbError(error, "We could not save your photo."));

  if (previous && previous !== storagePath) {
    await supabase.storage.from(PROFILE_PHOTOS_BUCKET).remove([previous]);
  }
  revalidatePath("/", "layout");
  return ok(null, storagePath ? "Photo updated." : "Photo removed.");
}
