import "server-only";
import { NextResponse } from "next/server";
import type { SearchResult } from "@/types/app";
import { getPublicSpace } from "@/features/spaces/queries";
import { spacePhotoUrl } from "@/lib/supabase/storage";
import { isUuid } from "@/schemas/common";

/**
 * Response shapes of /api/v1. The routes reuse the queries behind the website,
 * so rules live in one place; these mappers keep the public shape stable even
 * if a column is renamed. See docs/FUTURE_MOBILE_APP_READINESS.md.
 */
export const apiData = <T>(data: T, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ data, ...extra }, { headers: { "Cache-Control": "private, no-store" } });

export const apiError = (status: 400 | 404 | 500 | 503, code: string, message: string) =>
  NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });

/** Answers 503 in the usual JSON shape when the database cannot be reached, instead of an HTML error page. */
export async function orUnavailable(respond: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await respond();
  } catch (error) {
    console.error("[api]", error instanceof Error ? error.message : error);
    return apiError(503, "unavailable", "This could not be loaded. Try again shortly.");
  }
}

/** A public listing, or null. Owners can preview their hidden listings on the website, but the API only ever returns public ones. */
export async function getApiSpace(id: string) {
  const space = isUuid(id) ? await getPublicSpace(id) : null;
  return space?.listing_status === "published" ? space : null;
}

export function toSpaceSummary(s: SearchResult) {
  return {
    id: s.id,
    name: s.space_name,
    category: s.category,
    neighbourhood: s.neighbourhood,
    city: s.city,
    capacity: s.capacity,
    pricing: { type: s.pricing_type, amount: s.price_amount, unit: s.pricing_unit, currency: s.currency, lowCost: s.is_low_cost },
    facilities: s.facilities,
    women: {
      friendly: s.women_friendly,
      only: s.women_only,
      ledProvider: s.women_led_provider,
      platformVerified: s.women_verification_status === "verified",
    },
    organization: s.organization_id ? { id: s.organization_id, name: s.organization_name } : null,
    coverPhotoUrl: spacePhotoUrl(s.cover_photo_path),
  };
}
