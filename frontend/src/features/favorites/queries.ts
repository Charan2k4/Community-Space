import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getFavoriteIds(userId: string | null | undefined): Promise<Set<string>> {
  if (!userId) return new Set();
  const supabase = await createClient();
  const { data } = await supabase.from("favorites").select("space_id").eq("user_id", userId).throwOnError();
  return new Set((data ?? []).map((f) => f.space_id));
}

/** Saved spaces with the fields needed for cards. Hidden/unpublished spaces drop out via RLS. */
export async function getFavoriteSpaces(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("favorites")
    .select(
      "id, created_at, spaces(id, space_name, category, neighbourhood, city, state, capacity, pricing_type, price_amount, pricing_unit, currency, facilities, suitable_purposes, listing_status, organization_id, created_at, space_photos(storage_path, display_order), space_women_features(women_friendly, women_only, women_led_provider, verification_status), organizations(organization_name))",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load favourites: ${error.message}`);
  return (data ?? []).filter((f) => f.spaces && f.spaces.listing_status === "published");
}
