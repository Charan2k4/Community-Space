"use client";

import Form from "next/form";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { exploreHref, type ExploreFilters } from "../search-params";

const SORT_LABELS: Record<ExploreFilters["sort"], string> = {
  relevance: "Best match",
  newest: "Newest",
  capacity_asc: "Capacity: smallest first",
  capacity_desc: "Capacity: largest first",
  price_asc: "Price: lowest first",
  name: "Name (A–Z)",
};

/** Search box + sort; both keep every other filter. */
export function ExploreToolbar({ filters }: { filters: ExploreFilters }) {
  const router = useRouter();
  const keep = (["location", "category", "purpose", "facility", "price", "women", "capacity", "date", "collection", "sort"] as const)
    .map((key) => [key, filters[key]] as const)
    .filter(([, v]) => (Array.isArray(v) ? v.length > 0 : v !== null && v !== "" && v !== "relevance"));

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Form action="/explore" role="search" className="flex flex-1 gap-2">
        {keep.map(([key, value]) => (
          <input key={key} type="hidden" name={key} value={Array.isArray(value) ? value.join(",") : String(value)} />
        ))}
        <label className="relative flex-1">
          <span className="sr-only">Search spaces</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input name="q" defaultValue={filters.q} placeholder="Search by name, place or activity" className="h-10 pl-9" />
        </label>
        <Button type="submit" className="h-10 px-4">Search</Button>
      </Form>
      <Select
        value={filters.sort}
        onValueChange={(value) => router.push(exploreHref(filters, { sort: value, page: null }))}
      >
        <SelectTrigger className="h-10 w-full sm:w-56" aria-label="Sort results">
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
