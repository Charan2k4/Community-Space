import type { Metadata } from "next";
import Link from "next/link";
import { HeartHandshake, SearchX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { FormAlert } from "@/components/shared/form-alert";
import { SpaceCard, SpaceCardGrid } from "@/features/spaces/components/space-card";
import { ExploreFilterPanel } from "@/features/discovery/components/explore-filters";
import { ExploreToolbar } from "@/features/discovery/components/explore-toolbar";
import { ExplorePagination } from "@/features/discovery/components/explore-pagination";
import { searchSpaces } from "@/features/discovery/queries";
import { activeFilterCount, exploreHref, parseExploreParams, type ExploreFilters } from "@/features/discovery/search-params";
import { getFavoriteIds } from "@/features/favorites/queries";
import { getSessionUser } from "@/lib/auth";
import { CATEGORY_LABELS, FACILITY_LABELS, PRICE_TIER_LABELS, PURPOSE_LABELS } from "@/lib/constants";
import { formatDate, pluralize, todayInTimeZone } from "@/lib/format";

export const metadata: Metadata = {
  title: "Explore spaces",
  description: "Search community halls, classrooms, meeting rooms and more. Filter by price, capacity, facilities and women-focused features.",
};

const COLLECTION_INFO = {
  women: {
    title: "Women-friendly spaces",
    text: "Spaces their providers describe as women-friendly or women-only. Add filters for washrooms, childcare, privacy and more.",
  },
  "women-ngo": {
    title: "Spaces for NGOs working with women",
    text: "Women-friendly spaces suited to skill development, financial literacy, vocational training, entrepreneurship, self-help groups, networking and awareness programmes, at free, discounted or low-cost rates.",
  },
  affordable: {
    title: "Free & affordable spaces",
    text: "Free, discounted (community rate) and low-cost spaces. Low-cost thresholds are set by the platform per pricing unit.",
  },
} as const;

const WOMEN_CHIP: Record<string, string> = {
  women_friendly: "Women-friendly",
  women_only: "Women-only",
  women_led: "Women-led provider",
  washroom: "Washroom",
  childcare: "Childcare",
  menstrual_hygiene: "Menstrual hygiene",
  privacy: "Privacy features",
  security: "Security features",
};

export default async function ExplorePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseExploreParams(await searchParams);
  const user = await getSessionUser();
  const [outcome, favoriteIds] = await Promise.all([searchSpaces(filters), getFavoriteIds(user?.id)]);
  const page = filters.page ?? 1;
  const collection = filters.collection ? COLLECTION_INFO[filters.collection] : null;
  const chips = buildChips(filters);

  return (
    <div className="container-page py-8 md:py-10">
      <div className="mb-6 space-y-2">
        <h1 className="text-3xl font-semibold sm:text-4xl">{collection?.title ?? "Explore spaces"}</h1>
        <p className="max-w-3xl text-muted-foreground">
          {collection?.text ?? "Community halls, classrooms, meeting rooms and more, shared by people and organizations near you."}
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[17rem_1fr]">
        <ExploreFilterPanel filters={filters} today={todayInTimeZone()} activeCount={activeFilterCount(filters)} />

        <div className="min-w-0 space-y-5">
          <ExploreToolbar filters={filters} />

          {(chips.length > 0 || collection) && (
            <div className="flex flex-wrap items-center gap-2">
              {collection && (
                <Link
                  href={exploreHref(filters, { collection: null, page: null })}
                  className="inline-flex items-center gap-1 rounded-full bg-women-soft px-3 py-1 text-xs font-medium text-women-foreground hover:bg-women-soft/70"
                >
                  <HeartHandshake className="size-3.5" /> {collection.title} <X className="size-3" aria-label="remove" />
                </Link>
              )}
              {chips.map((chip) => (
                <Link
                  key={chip.key}
                  href={chip.href}
                  className="inline-flex items-center gap-1 rounded-full border bg-card px-3 py-1 text-xs hover:bg-muted"
                >
                  {chip.label} <X className="size-3" aria-label="remove" />
                </Link>
              ))}
            </div>
          )}

          <FormAlert message={outcome.error} />

          {!outcome.error && (
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {outcome.total > 0
                ? `${pluralize(outcome.total, "space")} found${filters.q ? ` for “${filters.q}”` : ""}`
                : null}
            </p>
          )}

          {outcome.results.length > 0 ? (
            <>
              <SpaceCardGrid>
                {outcome.results.map((space, i) => (
                  <SpaceCard key={space.id} space={space} favorited={favoriteIds.has(space.id)} signedIn={Boolean(user)} priority={i < 3} />
                ))}
              </SpaceCardGrid>
              <ExplorePagination filters={filters} page={page} totalPages={outcome.totalPages} />
            </>
          ) : (
            !outcome.error && (
              <EmptyState
                icon={SearchX}
                title={page > 1 ? "No more results on this page" : "No spaces match your search"}
                description={
                  page > 1
                    ? "Go back to the first page of results."
                    : "Try removing some filters, searching a nearby neighbourhood, or choosing a different date."
                }
                action={
                  <>
                    <Button asChild variant="outline">
                      <Link href={page > 1 ? exploreHref(filters, { page: null }) : "/explore"}>
                        {page > 1 ? "First page" : "Clear all filters"}
                      </Link>
                    </Button>
                    <Button asChild>
                      <Link href={user ? "/dashboard/spaces/new" : "/register?as=owner"}>List a space</Link>
                    </Button>
                  </>
                }
              />
            )
          )}
        </div>
      </div>
    </div>
  );
}

function buildChips(filters: ExploreFilters) {
  const chips: { key: string; label: string; href: string }[] = [];
  const without = (key: keyof ExploreFilters, value?: string) => {
    const current = filters[key];
    const next = Array.isArray(current) && value ? current.filter((v) => v !== value) : null;
    return exploreHref(filters, { [key]: next as string[] | null, page: null });
  };
  if (filters.location) chips.push({ key: "location", label: `Near “${filters.location}”`, href: without("location") });
  if (filters.date) chips.push({ key: "date", label: `Open on ${formatDate(filters.date, "d MMM")}`, href: without("date") });
  if (filters.capacity) chips.push({ key: "capacity", label: `${filters.capacity}+ people`, href: without("capacity") });
  filters.price.forEach((v) => chips.push({ key: `price-${v}`, label: PRICE_TIER_LABELS[v], href: without("price", v) }));
  filters.women.forEach((v) => chips.push({ key: `women-${v}`, label: WOMEN_CHIP[v], href: without("women", v) }));
  filters.category.forEach((v) => chips.push({ key: `cat-${v}`, label: CATEGORY_LABELS[v], href: without("category", v) }));
  filters.purpose.forEach((v) => chips.push({ key: `pur-${v}`, label: PURPOSE_LABELS[v], href: without("purpose", v) }));
  filters.facility.forEach((v) => chips.push({ key: `fac-${v}`, label: FACILITY_LABELS[v], href: without("facility", v) }));
  return chips;
}
