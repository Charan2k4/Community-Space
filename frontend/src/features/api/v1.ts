import "server-only";
import { NextResponse } from "next/server";
import type { SearchResult } from "@/types/app";
import { spacePhotoUrl } from "@/lib/supabase/storage";

/**
 * Response shapes of /api/v1. The routes reuse the queries behind the website,
 * so rules live in one place; these mappers keep the public shape stable even
 * if a column is renamed. See docs/FUTURE_MOBILE_APP_READINESS.md.
 */
export const apiData = <T>(data: T, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ data, ...extra }, { headers: { "Cache-Control": "private, no-store" } });

export const apiError = (status: 400 | 404 | 500 | 503, code: string, message: string) =>
  NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });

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
