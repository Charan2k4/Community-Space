import { z } from "zod";
import { CATEGORIES, FACILITIES, PURPOSES } from "@/features/spaces/schemas";
import { CATEGORY_LABELS, EXPLORE_PAGE_SIZE, FACILITY_LABELS, PRICE_TIER_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { ACTIVITY_GROUPS, PURPOSE_LABELS } from "@/lib/taxonomy";
import type { PriceTier, SpacePurpose } from "@/types/app";

export const PRICE_TIERS = ["free", "discounted", "low_cost", "paid"] as const satisfies readonly PriceTier[];
export const SORTS = ["relevance", "newest", "capacity_asc", "capacity_desc", "price_asc", "name"] as const;
/** Legacy `?collection=` values. Only read to redirect old links to explicit filters (see presets.ts). */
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
  "verified",
] as const;
export type WomenFlag = (typeof WOMEN_FLAGS)[number];

/** Labels for the women-focused filters, shared by the filter panel and the chips. All but Platform Verified are provider-declared. */
export const WOMEN_FILTER_LABELS = {
  women_friendly: "Women-friendly",
  women_only: "Women-only",
  women_led: "Women-led provider",
  washroom: "Washroom available",
  childcare: "Childcare available",
  menstrual_hygiene: "Menstrual hygiene products",
  privacy: "Privacy features",
  security: "Security features",
  verified: "Platform Verified",
} satisfies Record<WomenFlag, string>;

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
 * Database arguments for search_spaces. Exactly the filters in the URL, and
 * therefore exactly the filters shown as selected and as chips: no hidden extras.
 */
export function toRpcArgs(filters: ExploreFilters) {
  const f = filters;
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
    p_verified: has("verified"),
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

export interface FilterChip {
  key: string;
  label: string;
  /** Explore URL with this filter removed (and every other filter kept). */
  href: string;
  tone: "default" | "women";
}

/**
 * One removable chip per applied filter. A whole activity group that is
 * selected (e.g. every women-focused activity) is shown as one chip.
 */
export function buildFilterChips(filters: ExploreFilters): FilterChip[] {
  const chips: FilterChip[] = [];
  const href = (overrides: Record<string, string | string[] | number | null>) =>
    exploreHref(filters, { ...overrides, collection: null, page: null });
  const without = <K extends "category" | "purpose" | "facility" | "price" | "women">(key: K, values: readonly string[]) =>
    href({ [key]: (filters[key] as string[]).filter((v) => !values.includes(v)) });

  if (filters.location) chips.push({ key: "location", label: `Near “${filters.location}”`, href: href({ location: null }), tone: "default" });
  if (filters.date) chips.push({ key: "date", label: `Open on ${formatDate(filters.date, "d MMM")}`, href: href({ date: null }), tone: "default" });
  if (filters.capacity) chips.push({ key: "capacity", label: `${filters.capacity}+ people`, href: href({ capacity: null }), tone: "default" });
  for (const v of filters.price) chips.push({ key: `price-${v}`, label: PRICE_TIER_LABELS[v], href: without("price", [v]), tone: "default" });
  for (const v of filters.women) chips.push({ key: `women-${v}`, label: WOMEN_FILTER_LABELS[v], href: without("women", [v]), tone: "women" });
  for (const v of filters.category) chips.push({ key: `category-${v}`, label: CATEGORY_LABELS[v], href: without("category", [v]), tone: "default" });

  for (const group of ACTIVITY_GROUPS) {
    const groupPurposes = group.purposes as readonly SpacePurpose[];
    const selected = groupPurposes.filter((p) => filters.purpose.includes(p));
    if (selected.length === 0) continue;
    if (selected.length === groupPurposes.length && groupPurposes.length > 1) {
      chips.push({ key: `purpose-group-${group.id}`, label: `All ${group.title.toLowerCase()}`, href: without("purpose", groupPurposes), tone: group.tone });
    } else {
      for (const p of selected) chips.push({ key: `purpose-${p}`, label: PURPOSE_LABELS[p], href: without("purpose", [p]), tone: group.tone });
    }
  }

  for (const v of filters.facility) chips.push({ key: `facility-${v}`, label: FACILITY_LABELS[v], href: without("facility", [v]), tone: "default" });
  return chips;
}

/** Explore URL with every filter removed, keeping the search text and sort order. */
export function clearFiltersHref(filters: ExploreFilters): string {
  return exploreHref({ q: filters.q, sort: filters.sort });
}

/** Stable string for the applied filters; used to re-sync uncontrolled filter inputs after navigation. */
export function filtersKey(filters: ExploreFilters): string {
  return exploreHref(filters, { page: null });
}
