import { describe, expect, it } from "vitest";
import { EXPLORE_PRESETS, SPACE_TYPE_PRESETS, legacyCollectionHref, matchPreset, presetHref } from "@/features/discovery/presets";
import { buildFilterChips, clearFiltersHref, exploreHref, filtersKey, parseExploreParams, toRpcArgs } from "@/features/discovery/search-params";
import { WOMEN_FOCUSED_PURPOSES } from "@/lib/taxonomy";

/** Parse an /explore href the way the page does. */
const parseHref = (href: string) => parseExploreParams(Object.fromEntries(new URL(href, "http://x").searchParams));

describe("presets put every filter in the URL", () => {
  it.each(Object.values(EXPLORE_PRESETS))("$title", (preset) => {
    const f = parseHref(presetHref(preset));
    expect(f.collection).toBe("");
    for (const v of preset.filters.women ?? []) expect(f.women).toContain(v);
    for (const v of preset.filters.purpose ?? []) expect(f.purpose).toContain(v);
    for (const v of preset.filters.price ?? []) expect(f.price).toContain(v);
    // ...and the database query receives exactly what the URL says.
    const args = toRpcArgs(f);
    if (preset.filters.purpose) expect(args.p_purposes).toEqual(preset.filters.purpose);
    if (preset.filters.price) expect(args.p_price_tiers).toEqual(preset.filters.price);
  });

  it("links every homepage space type to its category filter", () => {
    for (const preset of SPACE_TYPE_PRESETS) {
      expect(parseHref(presetHref(preset)).category).toEqual(preset.filters.category);
    }
  });
});

describe("matchPreset (page title only, never changes the query)", () => {
  it("names women-only results 'Women-Only Spaces' even though women-only spaces are also women-friendly", () => {
    expect(matchPreset(parseExploreParams({ women: "women_only" }))?.id).toBe("women-only");
    expect(matchPreset(parseExploreParams({ women: "women_friendly,women_only" }))?.id).toBe("women-only");
  });
  it("prefers the most specific preset", () => {
    const f = parseHref(presetHref(EXPLORE_PRESETS["women-programmes"]));
    expect(matchPreset(f)?.id).toBe("women-programmes");
  });
  it("returns null when nothing matches", () => {
    expect(matchPreset(parseExploreParams({ q: "hall" }))).toBeNull();
  });
});

describe("legacy ?collection= links", () => {
  it("translate into explicit filters and keep the search text", () => {
    const href = legacyCollectionHref(parseExploreParams({ collection: "women", q: "hall" }));
    expect(href).toBe("/explore?q=hall&women=women_friendly");
  });
  it("leave URLs without a collection alone", () => {
    expect(legacyCollectionHref(parseExploreParams({ q: "hall" }))).toBeNull();
  });
});

describe("applied filter chips", () => {
  it("shows one removable chip per applied filter, and each chip removes only its own filter", () => {
    const filters = parseExploreParams({ women: "women_friendly,childcare", facility: "projector", capacity: "20", q: "hall" });
    const chips = buildFilterChips(filters);
    expect(chips.map((c) => c.key)).toEqual(["capacity", "women-women_friendly", "women-childcare", "facility-projector"]);
    expect(chips.map((c) => c.label).slice(0, 3)).toEqual(["20+ people", "Women-friendly", "Childcare available"]);
    const childcare = chips.find((c) => c.key === "women-childcare")!;
    const after = parseHref(childcare.href);
    expect(after.women).toEqual(["women_friendly"]);
    expect(after.facility).toEqual(["projector"]);
    expect(after.capacity).toBe(20);
    expect(after.q).toBe("hall");
  });

  it("marks women-focused chips with the women tone", () => {
    const chips = buildFilterChips(parseExploreParams({ women: "women_only", category: "classroom" }));
    expect(chips.find((c) => c.key === "women-women_only")?.tone).toBe("women");
    expect(chips.find((c) => c.key === "category-classroom")?.tone).toBe("default");
  });

  it("collapses a fully selected activity group into one chip that removes the whole group", () => {
    const filters = parseExploreParams({ purpose: [...WOMEN_FOCUSED_PURPOSES, "meeting"].join(",") });
    const chips = buildFilterChips(filters);
    const group = chips.find((c) => c.key === "purpose-group-women")!;
    expect(group.label).toBe("All women-focused activities");
    expect(parseHref(group.href).purpose).toEqual(["meeting"]);
    expect(chips.find((c) => c.key === "purpose-meeting")).toBeDefined();
  });

  it("returns no chips when no filter is applied (search text and sort are not filters)", () => {
    expect(buildFilterChips(parseExploreParams({ q: "hall", sort: "newest" }))).toEqual([]);
  });

  it("Clear all keeps the search text and sort order but removes every filter", () => {
    const filters = parseExploreParams({ q: "hall", sort: "newest", women: "women_friendly", price: "free", location: "Pune" });
    expect(clearFiltersHref(filters)).toBe("/explore?q=hall&sort=newest");
  });

  it("filtersKey changes when filters change and ignores the page number", () => {
    const a = parseExploreParams({ women: "women_friendly", page: "2" });
    const b = parseExploreParams({ women: "women_friendly" });
    const c = parseExploreParams({ women: "women_only" });
    expect(filtersKey(a)).toBe(filtersKey(b));
    expect(filtersKey(a)).not.toBe(filtersKey(c));
  });

  it("chip links reset paging", () => {
    const chips = buildFilterChips(parseExploreParams({ women: "women_friendly", page: "3" }));
    expect(new URL(chips[0].href, "http://x").searchParams.has("page")).toBe(false);
    expect(exploreHref({ page: 1 })).toBe("/explore");
  });
});
