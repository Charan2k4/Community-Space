import { z } from "zod";
import { CATEGORIES, FACILITIES, PURPOSES } from "@/features/spaces/schemas";
import { EXPLORE_PAGE_SIZE, WOMEN_FOCUSED_PURPOSES } from "@/lib/constants";
import type { PriceTier } from "@/types/app";

export const PRICE_TIERS = ["free", "discounted", "low_cost", "paid"] as const satisfies readonly PriceTier[];
export const SORTS = ["relevance", "newest", "capacity_asc", "capacity_desc", "price_asc", "name"] as const;
export const COLLECTIONS = ["women", "women-ngo", "affordable"] as const;

export const WOMEN_FLAGS = [
  "women_friendly",
  "women_only",
  "women_led",
  "washroom",
  "childcare",
  "menstrual_hygiene",
  "privacy",
  "security",
] as const;
export type WomenFlag = (typeof WOMEN_FLAGS)[number];

type RawParams = Record<string, string | string[] | undefined>;

const list = <T extends string>(values: readonly T[]) =>
  z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => {
      const items = (Array.isArray(v) ? v : (v ?? "").split(",")).map((s) => s.trim()).filter(Boolean);
      return [...new Set(items)].filter((s): s is T => (values as readonly string[]).includes(s));
    });

const text = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 100) ?? "");

const positiveInt = (fallback: number | null, max: number) =>
  z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => {
      const n = Number.parseInt((Array.isArray(v) ? v[0] : v) ?? "", 10);
      return Number.isFinite(n) && n > 0 ? Math.min(n, max) : fallback;
    });

const filtersSchema = z.object({
  q: text,
  location: text,
  category: list(CATEGORIES),
  purpose: list(PURPOSES),
  facility: list(FACILITIES),
  price: list(PRICE_TIERS),
  women: list(WOMEN_FLAGS),
  capacity: positiveInt(null, 100000),
  date: text.transform((v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "")),
  sort: text.transform((v) => ((SORTS as readonly string[]).includes(v) ? (v as (typeof SORTS)[number]) : "relevance")),
  collection: text.transform((v) => ((COLLECTIONS as readonly string[]).includes(v) ? (v as (typeof COLLECTIONS)[number]) : "")),
  page: positiveInt(1, 500),
});

export type ExploreFilters = z.output<typeof filtersSchema>;

/** Parse untrusted URL search params into safe, typed filters. Never throws. */
export function parseExploreParams(raw: RawParams): ExploreFilters {
  const parsed = filtersSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  return filtersSchema.parse({});
}

/**
 * Curated collections are presets on top of the normal filters:
 *   women      -> women-friendly spaces
 *   women-ngo  -> women-friendly spaces suited to women-focused programmes run by NGOs
 *   affordable -> free, discounted or low-cost spaces
 */
export function applyCollection(filters: ExploreFilters): ExploreFilters {
  const f = { ...filters, women: [...filters.women], purpose: [...filters.purpose], price: [...filters.price] };
  if (f.collection === "women" || f.collection === "women-ngo") {
    if (!f.women.includes("women_friendly")) f.women.push("women_friendly");
  }
  if (f.collection === "women-ngo" && f.purpose.length === 0) f.purpose = [...WOMEN_FOCUSED_PURPOSES];
  if ((f.collection === "affordable" || f.collection === "women-ngo") && f.price.length === 0) {
    f.price = ["free", "discounted", "low_cost"];
  }
  return f;
}

export function toRpcArgs(filters: ExploreFilters) {
  const f = applyCollection(filters);
  const has = (flag: WomenFlag) => f.women.includes(flag);
  return {
    p_query: f.q || undefined,
    p_location: f.location || undefined,
    p_categories: f.category.length ? f.category : undefined,
    p_purposes: f.purpose.length ? f.purpose : undefined,
    p_facilities: f.facility.length ? f.facility : undefined,
    p_price_tiers: f.price.length ? f.price : undefined,
    p_min_capacity: f.capacity ?? undefined,
    p_available_on: f.date || undefined,
    p_women_friendly: has("women_friendly"),
    p_women_only: has("women_only"),
    p_women_led: has("women_led"),
    p_washroom: has("washroom"),
    p_childcare: has("childcare"),
    p_menstrual_hygiene: has("menstrual_hygiene"),
    p_privacy: has("privacy"),
    p_security: has("security"),
    p_sort: f.sort,
    p_limit: EXPLORE_PAGE_SIZE,
    p_offset: ((f.page ?? 1) - 1) * EXPLORE_PAGE_SIZE,
  };
}

/** Build an /explore URL, keeping existing filters and overriding some. */
export function exploreHref(filters: Partial<Record<keyof ExploreFilters, unknown>>, overrides: Record<string, string | string[] | number | null> = {}): string {
  const params = new URLSearchParams();
  const merged: Record<string, unknown> = { ...filters, ...overrides };
  for (const [key, value] of Object.entries(merged)) {
    if (value === null || value === undefined || value === "") continue;
    if (key === "page" && Number(value) <= 1) continue;
    if (key === "sort" && value === "relevance") continue;
    if (Array.isArray(value)) {
      if (value.length) params.set(key, value.join(","));
    } else {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `/explore?${qs}` : "/explore";
}

export function activeFilterCount(filters: ExploreFilters): number {
  return (
    filters.category.length +
    filters.purpose.length +
    filters.facility.length +
    filters.price.length +
    filters.women.length +
    (filters.capacity ? 1 : 0) +
    (filters.date ? 1 : 0) +
    (filters.location ? 1 : 0)
  );
}
