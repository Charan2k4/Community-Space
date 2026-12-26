import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getManageableOrganizations, MANAGER_ROLES } from "@/features/organizations/queries";
import type { SessionUser } from "@/lib/auth";
import { isUuid } from "@/schemas/common";
import type { ListingStatus, PricingType, PricingUnit, SearchResult } from "@/types/app";

/**
 * Columns of `spaces` readable through the API. The exact location (address,
 * postal code, coordinates) is deliberately excluded: it is only available via
 * the get_space_location() function (see migration ..._space_location_privacy).
 */
export const SPACE_COLUMNS =
  "id, owner_id, organization_id, space_name, category, description, neighbourhood, city, state, capacity, suitable_purposes, facilities, resources, pricing_type, price_amount, pricing_unit, currency, usage_rules, timezone, listing_status, created_at, updated_at";

export interface SpaceLocation {
  address: string;
  postal_code: string;
  latitude: number | null;
  longitude: number | null;
}

/** The exact location, or null when the viewer may not see it. */
export async function getSpaceLocation(spaceId: string): Promise<SpaceLocation | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_space_location", { p_space_id: spaceId }).throwOnError();
  return (data?.[0] as SpaceLocation | undefined) ?? null;
}

/** IDs of every space the user may manage (own listings + organizations they manage). */
export async function getManagedSpaceIds(userId: string): Promise<string[]> {
  const supabase = await createClient();
  const orgs = await getManageableOrganizations(userId);
  const orgIds = orgs.map((o) => o.organization.id);
  let query = supabase.from("spaces").select("id");
  query = orgIds.length
    ? query.or(`owner_id.eq.${userId},organization_id.in.(${orgIds.join(",")})`)
    : query.eq("owner_id", userId);
  const { data, error } = await query;
  if (error) throw new Error(`Could not load your spaces: ${error.message}`);
  return (data ?? []).map((s) => s.id);
}

export interface ManagedSpaceSummary {
  id: string;
  space_name: string;
  city: string;
  neighbourhood: string;
  category: string;
  capacity: number;
  listing_status: ListingStatus;
  pricing_type: PricingType;
  price_amount: number | null;
  pricing_unit: PricingUnit | null;
  currency: string;
  updated_at: string;
  organization: { id: string; organization_name: string } | null;
  cover_photo: string | null;
  photo_count: number;
  edited_since_review: boolean;
  approved: boolean;
}

export async function getManagedSpaces(userId: string): Promise<ManagedSpaceSummary[]> {
  const ids = await getManagedSpaceIds(userId);
  if (ids.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("spaces")
    .select(
      "id, space_name, city, neighbourhood, category, capacity, listing_status, pricing_type, price_amount, pricing_unit, currency, updated_at, approved_at, edited_since_review, organizations(id, organization_name), space_photos(storage_path, display_order)",
    )
    .in("id", ids)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(`Could not load your spaces: ${error.message}`);
  return (data ?? []).map((s) => {
    const photos = [...(s.space_photos ?? [])].sort((a, b) => a.display_order - b.display_order);
    return {
      id: s.id,
      space_name: s.space_name,
      city: s.city,
      neighbourhood: s.neighbourhood,
      category: s.category,
      capacity: s.capacity,
      listing_status: s.listing_status,
      pricing_type: s.pricing_type,
      price_amount: s.price_amount,
      pricing_unit: s.pricing_unit,
      currency: s.currency,
      updated_at: s.updated_at,
      organization: s.organizations,
      cover_photo: photos[0]?.storage_path ?? null,
      photo_count: photos.length,
      edited_since_review: s.edited_since_review,
      approved: s.approved_at !== null,
    };
  });
}

/** A space the user may manage (owner or org manager), else null. Cached per request. */
export const getManagedSpace = cache(async (spaceId: string, user: SessionUser) => {
  if (!isUuid(spaceId)) return null;
  const supabase = await createClient();
  const { data: space } = await supabase
    .from("spaces")
    .select(`${SPACE_COLUMNS}, space_photos(*), space_women_features(*), organizations(id, organization_name)`)
    .eq("id", spaceId)
    .maybeSingle()
    .throwOnError();
  if (!space) return null;

  let canManage = space.owner_id === user.id;
  if (!canManage && space.organization_id) {
    const { data: membership } = await supabase
      .from("organization_members")
      .select("membership_role")
      .eq("organization_id", space.organization_id)
      .eq("user_id", user.id)
      .maybeSingle()
      .throwOnError();
    canManage = Boolean(membership && MANAGER_ROLES.includes(membership.membership_role));
  }
  if (!canManage) return null;

  const photos = [...(space.space_photos ?? [])].sort(
    (a, b) => a.display_order - b.display_order || a.created_at.localeCompare(b.created_at),
  );
  return { ...space, space_photos: photos, women: space.space_women_features };
});

/** Public listing details (RLS decides visibility). */
export async function getPublicSpace(spaceId: string) {
  const supabase = await createClient();
  const { data: space } = await supabase
    .from("spaces")
    .select(
      `${SPACE_COLUMNS}, space_photos(id, storage_path, display_order, created_at), space_women_features(*), organizations(id, organization_name, organization_type, description, email, phone, location, website, verification_status)`,
    )
    .eq("id", spaceId)
    .maybeSingle()
    .throwOnError();
  if (!space) return null;

  const { data: hostRows } = await supabase.rpc("get_space_host", { p_space_id: spaceId }).throwOnError();
  const photos = [...(space.space_photos ?? [])].sort(
    (a, b) => a.display_order - b.display_order || a.created_at.localeCompare(b.created_at),
  );
  return { ...space, space_photos: photos, women: space.space_women_features, host: hostRows?.[0] ?? null };
}

/** Null when the listings cannot be loaded, so the homepage never claims there are none. */
export async function getFeaturedSpaces(limit = 6): Promise<SearchResult[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_spaces", { p_sort: "newest", p_limit: limit });
  if (error) {
    console.error("[featured-spaces]", error.message);
    return null;
  }
  return (data ?? []) as SearchResult[];
}

/** Null when the listings cannot be loaded. */
export async function getWomenFriendlySpaces(limit = 3): Promise<SearchResult[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_spaces", {
    p_women_friendly: true,
    p_sort: "newest",
    p_limit: limit,
  });
  if (error) {
    console.error("[women-friendly-spaces]", error.message);
    return null;
  }
  return (data ?? []) as SearchResult[];
}

export async function getAffordabilitySettings(): Promise<Record<string, number>> {
  const supabase = await createClient();
  const { data } = await supabase.from("platform_settings").select("value").eq("key", "affordability").maybeSingle();
  const value = data?.value as { low_cost_max?: Record<string, number> } | null;
  return value?.low_cost_max ?? {};
}

/** Space types and activities administrators have switched off for new listings. */
export async function getDisabledTaxonomy(): Promise<{ categories: string[]; purposes: string[] }> {
  const supabase = await createClient();
  const { data } = await supabase.from("platform_settings").select("value").eq("key", "taxonomy").maybeSingle().throwOnError();
  const value = data?.value as { disabled_categories?: string[]; disabled_purposes?: string[] } | null;
  return { categories: value?.disabled_categories ?? [], purposes: value?.disabled_purposes ?? [] };
}

/** Review state and history of a listing, for its managers and administrators. */
export async function getListingReview(spaceId: string) {
  const supabase = await createClient();
  const [state, reviews] = await Promise.all([
    supabase.from("spaces").select("submitted_at, approved_at, edited_since_review").eq("id", spaceId).maybeSingle().throwOnError(),
    supabase.from("listing_reviews").select("id, action, comments, created_at").eq("space_id", spaceId).order("created_at", { ascending: false }).limit(20).throwOnError(),
  ]);
  return {
    submittedAt: state.data?.submitted_at ?? null,
    approvedAt: state.data?.approved_at ?? null,
    editedSinceReview: state.data?.edited_since_review ?? false,
    reviews: reviews.data ?? [],
  };
}
