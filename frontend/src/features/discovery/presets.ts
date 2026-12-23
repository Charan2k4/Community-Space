import { PAGE_NAMES } from "@/lib/navigation";
import { SPACE_TYPE_COLLECTIONS, WOMEN_FOCUSED_PURPOSES, type SpaceTypeCollectionId } from "@/lib/taxonomy";
import type { PriceTier } from "@/types/app";
import { exploreHref, type ExploreFilters } from "./search-params";

/**
 * Curated views of Explore Spaces (women-friendly, free and low-cost, ...).
 *
 * A preset is only a shortcut to ordinary filters: its link puts every filter
 * in the URL, so the filter panel shows each one as selected, each one is a
 * removable chip, and the database query receives exactly what is on screen.
 * Nothing is added behind the scenes.
 */

export const AFFORDABLE_PRICE_TIERS: PriceTier[] = ["free", "discounted", "low_cost"];

type PresetFilters = Partial<Pick<ExploreFilters, "women" | "purpose" | "price" | "category">>;

export type ExplorePresetId = "women-friendly" | "women-only" | "women-led" | "women-programmes" | "affordable";

export interface ExplorePreset {
  id: ExplorePresetId | SpaceTypeCollectionId;
  title: string;
  description: string;
  tone: "default" | "women";
  filters: PresetFilters;
}

export const EXPLORE_PRESETS: Record<ExplorePresetId, ExplorePreset> = {
  "women-friendly": {
    id: "women-friendly",
    title: PAGE_NAMES.womenFriendly,
    description:
      "Spaces their providers describe as welcoming for women's groups and programmes, including women-only spaces. Narrow down by washrooms, childcare, privacy and security.",
    tone: "women",
    filters: { women: ["women_friendly"] },
  },
  "women-only": {
    id: "women-only",
    title: PAGE_NAMES.womenOnly,
    description: "Spaces their providers reserve for women during bookings.",
    tone: "women",
    filters: { women: ["women_only"] },
  },
  "women-led": {
    id: "women-led",
    title: "Spaces from Women-Led Providers",
    description: "Spaces offered by women-led organisations, groups and owners.",
    tone: "women",
    filters: { women: ["women_led"] },
  },
  "women-programmes": {
    id: "women-programmes",
    title: "Spaces for NGOs Working with Women",
    description:
      "Women-friendly spaces suited to skill development, financial literacy, vocational training, entrepreneurship, self-help groups, women's networking and awareness programmes, at free, discounted or low-cost rates.",
    tone: "women",
    filters: { women: ["women_friendly"], purpose: [...WOMEN_FOCUSED_PURPOSES], price: [...AFFORDABLE_PRICE_TIERS] },
  },
  affordable: {
    id: "affordable",
    title: "Free and Low-Cost Spaces",
    description: "Free spaces, discounted community rates and low-cost spaces. Low-cost limits are set by the platform for each pricing unit.",
    tone: "default",
    filters: { price: [...AFFORDABLE_PRICE_TIERS] },
  },
};

/** Space-type browsing (homepage categories), as presets. */
export const SPACE_TYPE_PRESETS: ExplorePreset[] = SPACE_TYPE_COLLECTIONS.map((c) => ({
  id: c.id,
  title: c.title,
  description: c.description,
  tone: "default",
  filters: { category: [...c.categories] },
}));

export function presetHref(preset: ExplorePreset): string {
  return exploreHref(preset.filters);
}

function includesAll<T>(have: readonly T[], want: readonly T[] | undefined): boolean {
  return !want || want.every((v) => have.includes(v));
}

function presetMatches(preset: ExplorePreset, filters: ExploreFilters): boolean {
  const { women, purpose, price, category } = preset.filters;
  if (category && (filters.category.length !== category.length || !includesAll(filters.category, category))) return false;
  return includesAll(filters.women, women) && includesAll(filters.purpose, purpose) && includesAll(filters.price, price);
}

function weight(preset: ExplorePreset): number {
  const f = preset.filters;
  return (f.women?.length ?? 0) + (f.purpose?.length ?? 0) + (f.price?.length ?? 0) + (f.category?.length ?? 0);
}

/**
 * The page title for the current filters: the most specific preset whose
 * filters are all applied (e.g. "Women-Only Spaces" when women_only is on).
 * Purely descriptive; it never changes the query.
 */
export function matchPreset(filters: ExploreFilters): ExplorePreset | null {
  const candidates = [...Object.values(EXPLORE_PRESETS), ...SPACE_TYPE_PRESETS].filter((p) => presetMatches(p, filters));
  if (candidates.length === 0) return null;
  // Women-only is more specific than women-friendly even though both have one flag.
  const rank = (p: ExplorePreset) => weight(p) * 10 + (p.id === "women-only" ? 1 : 0);
  return candidates.sort((a, b) => rank(b) - rank(a))[0];
}

/**
 * Old links used `?collection=women|women-ngo|affordable`, which added filters
 * the page did not show. Translate them into explicit filters, with the same
 * meaning as before, so old bookmarks keep working and the result is visible.
 */
export function legacyCollectionHref(filters: ExploreFilters): string | null {
  if (!filters.collection) return null;
  const merged: ExploreFilters = { ...filters, women: [...filters.women], purpose: [...filters.purpose], price: [...filters.price] };
  if ((filters.collection === "women" || filters.collection === "women-ngo") && !merged.women.includes("women_friendly")) {
    merged.women.push("women_friendly");
  }
  if (filters.collection === "women-ngo" && merged.purpose.length === 0) merged.purpose = [...WOMEN_FOCUSED_PURPOSES];
  if ((filters.collection === "affordable" || filters.collection === "women-ngo") && merged.price.length === 0) {
    merged.price = [...AFFORDABLE_PRICE_TIERS];
  }
  return exploreHref(merged, { collection: null, page: null });
}
