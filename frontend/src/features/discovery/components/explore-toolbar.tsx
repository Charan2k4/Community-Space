"use client";

import Form from "next/form";
import { useRouter } from "next/navigation";
import { MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SEARCH_COPY } from "@/lib/navigation";
import { exploreHref, filtersKey, type ExploreFilters } from "../search-params";

const SORT_LABELS: Record<ExploreFilters["sort"], string> = {
  relevance: "Best match",
  newest: "Newest",
  capacity_asc: "Capacity: smallest first",
  capacity_desc: "Capacity: largest first",
  price_asc: "Price: lowest first",
  name: "Name (A–Z)",
};

/** Search text, location and sort. Each keeps every other applied filter. */
export function ExploreToolbar({ filters }: { filters: ExploreFilters }) {
  const router = useRouter();
  const keep = (["category", "purpose", "facility", "price", "women", "capacity", "date", "sort"] as const)
    .map((key) => [key, filters[key]] as const)
    .filter(([, v]) => (Array.isArray(v) ? v.length > 0 : v !== null && v !== "" && v !== "relevance"));

  return (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
      {/* Keyed by the applied filters so the text fields show the URL after any navigation. */}
      <Form key={filtersKey(filters)} action="/explore" role="search" aria-label="Search spaces" className="grid flex-1 gap-2 sm:grid-cols-[1.2fr_1fr_auto]">
        {keep.map(([key, value]) => (
          <input key={key} type="hidden" name={key} value={Array.isArray(value) ? value.join(",") : String(value)} />
        ))}
        <label className="relative block">
          <span className="sr-only">{SEARCH_COPY.whatLabel}</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input name="q" defaultValue={filters.q} placeholder={SEARCH_COPY.whatPlaceholder} className="h-11 pl-9" />
        </label>
        <label className="relative block">
          <span className="sr-only">{SEARCH_COPY.whereLabel}</span>
          <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input name="location" defaultValue={filters.location} placeholder={SEARCH_COPY.wherePlaceholder} className="h-11 pl-9" />
        </label>
        <Button type="submit" size="lg">
          {SEARCH_COPY.submit}
        </Button>
      </Form>
      <Select value={filters.sort} onValueChange={(value) => router.push(exploreHref(filters, { sort: value, page: null, collection: null }))}>
        <SelectTrigger className="w-full data-[size=default]:h-11 xl:w-56" aria-label="Sort results">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
