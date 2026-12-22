"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { fail, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";

export async function toggleFavorite(spaceId: string): Promise<ActionResult<{ favorited: boolean }>> {
  const user = await getSessionUser();
  if (!user) return fail("Sign in to save spaces to your favourites.");
  if (!z.uuid().safeParse(spaceId).success) return fail("Space not found.");

  const supabase = await createClient();
  const { data: removed, error: deleteError } = await supabase
    .from("favorites")
    .delete()
    .eq("user_id", user.id)
    .eq("space_id", spaceId)
    .select("id");
  if (deleteError) return fail(friendlyDbError(deleteError));

  let favorited = false;
  if (!removed?.length) {
    const { error } = await supabase.from("favorites").insert({ user_id: user.id, space_id: spaceId });
    if (error && error.code !== "23505") return fail(friendlyDbError(error, "We could not save this space."));
    favorited = true;
  }

  revalidatePath("/dashboard/favorites");
  revalidatePath("/dashboard");
  return ok({ favorited }, favorited ? "Saved to favourites." : "Removed from favourites.");
}
