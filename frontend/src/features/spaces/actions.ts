"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { fail, failFromZod, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { emptyToNull } from "@/schemas/common";
import { SPACE_PHOTOS_BUCKET } from "@/lib/supabase/storage";
import {
  listingStatusSchema,
  photoOrderSchema,
  photoRecordSchema,
  spaceFormSchema,
  type SpaceDetailsInput,
  type SpaceFormInput,
  type WomenFeaturesInput,
} from "./schemas";

function detailsToRow(d: SpaceDetailsInput) {
  const free = d.pricingType === "free";
  return {
    organization_id: d.organizationId,
    space_name: d.spaceName,
    category: d.category,
    description: d.description,
    address: d.address,
    neighbourhood: d.neighbourhood,
    city: d.city,
    state: d.state,
    postal_code: d.postalCode,
    latitude: d.latitude,
    longitude: d.longitude,
    capacity: d.capacity,
    suitable_purposes: d.suitablePurposes,
    facilities: d.facilities,
    resources: d.resources,
    pricing_type: d.pricingType,
    price_amount: free ? null : d.priceAmount,
    pricing_unit: free ? null : d.pricingUnit,
    usage_rules: emptyToNull(d.usageRules),
    timezone: d.timezone,
  };
}

function womenToRow(w: WomenFeaturesInput) {
  return {
    women_friendly: w.womenFriendly || w.womenOnly,
    women_only: w.womenOnly,
    women_led_provider: w.womenLedProvider,
    washroom_available: w.washroomAvailable,
    childcare_available: w.childcareAvailable,
    menstrual_hygiene_available: w.menstrualHygieneAvailable,
    privacy_features: w.privacyFeatures,
    security_features: w.securityFeatures,
  };
}

function revalidateSpace(spaceId: string) {
  revalidatePath(`/spaces/${spaceId}`);
  revalidatePath("/dashboard/spaces", "layout");
  revalidatePath("/explore");
  revalidatePath("/");
}

export async function createSpace(input: SpaceFormInput): Promise<ActionResult<{ id: string }>> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = spaceFormSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { details, women } = parsed.data;

  if (!details.organizationId && !hasRole(user, "owner")) {
    return fail("Enable the space owner capability on your profile to list a personal space.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("spaces")
    .insert({ ...detailsToRow(details), owner_id: user.id, listing_status: "draft" })
    .select("id")
    .single();
  if (error || !data) return fail(friendlyDbError(error, "We could not create the listing."));

  // The features row is created by a database trigger; fill it in.
  const { error: womenError } = await supabase.from("space_women_features").update(womenToRow(women)).eq("space_id", data.id);
  if (womenError) {
    return ok({ id: data.id }, "Listing created, but the women-focused details could not be saved. Please edit the listing to try again.");
  }

  revalidateSpace(data.id);
  return ok({ id: data.id }, "Draft saved. Add photos and opening times, then submit it for approval.");
}

export async function updateSpace(spaceId: string, input: SpaceFormInput): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  if (!z.uuid().safeParse(spaceId).success) return fail("Listing not found.");
  const parsed = spaceFormSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { details, women } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.from("spaces").update(detailsToRow(details)).eq("id", spaceId).select("id");
  if (error) return fail(friendlyDbError(error, "We could not save the listing."));
  if (!data?.length) return fail("You are not allowed to edit this listing.");

  const { error: womenError } = await supabase.from("space_women_features").update(womenToRow(women)).eq("space_id", spaceId);
  if (womenError) return fail(friendlyDbError(womenError, "The listing was saved, but the women-focused details were not."));

  revalidateSpace(spaceId);
  return ok(null, "Listing saved.");
}

export async function setListingStatus(spaceId: string, status: string): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = listingStatusSchema.safeParse({ spaceId, status });
  if (!parsed.success) return fail("Invalid status.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("spaces")
    .update({ listing_status: parsed.data.status })
    .eq("id", parsed.data.spaceId)
    .select("id");
  if (error) return fail(friendlyDbError(error, "We could not change the listing status."));
  if (!data?.length) return fail("You are not allowed to change this listing.");

  revalidateSpace(parsed.data.spaceId);
  const messages = {
    pending_approval: "Submitted. The platform team will review your listing.",
    published: "Listing is public again.",
    unpublished: "Listing hidden from search.",
    draft: "Listing moved to drafts.",
  };
  return ok(null, messages[parsed.data.status]);
}

/** Safe delete: archived when the listing has booking history (see delete_space). */
export async function deleteSpace(spaceId: string): Promise<ActionResult<{ result: "deleted" | "archived" }>> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  if (!z.uuid().safeParse(spaceId).success) return fail("Listing not found.");

  const supabase = await createClient();
  const { data: photos, error: photosError } = await supabase.from("space_photos").select("storage_path").eq("space_id", spaceId);
  // Without the list, the photo files would be left behind for good.
  if (photosError) return fail(friendlyDbError(photosError, "We could not delete the listing."));

  const { data, error } = await supabase.rpc("delete_space", { p_space_id: spaceId });
  if (error) return fail(friendlyDbError(error, "We could not delete the listing."));
  const result = data === "archived" ? "archived" : "deleted";

  if (result === "deleted" && photos?.length) {
    // Rows are gone (cascade); remove the files too. A storage policy lets the
    // uploader delete files whose listing no longer exists.
    const { error: storageError } = await supabase.storage
      .from(SPACE_PHOTOS_BUCKET)
      .remove(photos.map((p) => p.storage_path));
    if (storageError) console.error("[delete-space] storage cleanup failed", storageError.message);
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath("/explore");
  return ok(
    { result },
    result === "archived"
      ? "Listing archived. Its booking history has been kept and pending requests were cancelled."
      : "Listing deleted.",
  );
}

/** Records a photo the browser has already uploaded to space-photos/{spaceId}/... */
export async function addSpacePhoto(spaceId: string, storagePath: string): Promise<ActionResult<{ id: string }>> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = photoRecordSchema.safeParse({ spaceId, storagePath });
  if (!parsed.success || !storagePath.startsWith(`${spaceId}/`)) return fail("Invalid photo.");

  const supabase = await createClient();
  const { count } = await supabase
    .from("space_photos")
    .select("id", { count: "exact", head: true })
    .eq("space_id", spaceId);

  const { data, error } = await supabase
    .from("space_photos")
    .insert({ space_id: spaceId, storage_path: storagePath, display_order: count ?? 0 })
    .select("id")
    .single();
  if (error || !data) {
    // Do not leave an orphaned upload behind.
    await supabase.storage.from(SPACE_PHOTOS_BUCKET).remove([storagePath]);
    return fail(friendlyDbError(error, "We could not save that photo."));
  }

  revalidateSpace(spaceId);
  return ok({ id: data.id });
}

export async function deleteSpacePhoto(photoId: string): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  if (!z.uuid().safeParse(photoId).success) return fail("Photo not found.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("space_photos")
    .delete()
    .eq("id", photoId)
    .select("space_id, storage_path");
  if (error) return fail(friendlyDbError(error, "We could not delete that photo."));
  const row = data?.[0];
  if (!row) return fail("You are not allowed to delete that photo.");

  await supabase.storage.from(SPACE_PHOTOS_BUCKET).remove([row.storage_path]);
  revalidateSpace(row.space_id);
  return ok(null, "Photo deleted.");
}

export async function reorderSpacePhotos(spaceId: string, orderedIds: string[]): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = photoOrderSchema.safeParse({ spaceId, orderedIds });
  if (!parsed.success) return fail("Invalid photo order.");

  const supabase = await createClient();
  for (const [index, id] of parsed.data.orderedIds.entries()) {
    const { error } = await supabase
      .from("space_photos")
      .update({ display_order: index })
      .eq("id", id)
      .eq("space_id", parsed.data.spaceId);
    if (error) return fail(friendlyDbError(error, "We could not reorder the photos."));
  }

  revalidateSpace(parsed.data.spaceId);
  return ok(null, "Photo order saved.");
}
