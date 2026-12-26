import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BadgeCheck, SearchX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { FormAlert } from "@/components/common/form-alert";
import { SpaceCard, SpaceCardGrid } from "@/features/spaces/components/space-card";
import { ExploreFilterPanel } from "@/features/discovery/components/explore-filters";
import { ExploreToolbar } from "@/features/discovery/components/explore-toolbar";
import { ExplorePagination } from "@/features/discovery/components/explore-pagination";
import { legacyCollectionHref, matchPreset } from "@/features/discovery/presets";
import { searchSpaces } from "@/features/discovery/queries";
import {
  activeFilterCount,
  buildFilterChips,
  clearFiltersHref,
  exploreHref,
  parseExploreParams,
} from "@/features/discovery/search-params";
import { getFavoriteIds } from "@/features/favorites/queries";
import { getSessionUser } from "@/lib/auth";
import { pluralize, todayInTimeZone } from "@/lib/format";
import { PAGE_NAMES, listSpaceHref } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: PAGE_NAMES.explore,
  description: "Search community halls, classrooms, meeting rooms and more. Filter by price, capacity, facilities and women-focused features.",
};

export default async function ExplorePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseExploreParams(await searchParams);

  // Old ?collection= links added hidden filters; send them to the same search with every filter visible.
  const legacy = legacyCollectionHref(filters);
  if (legacy) redirect(legacy);

  const user = await getSessionUser();
  const [outcome, favoriteIds] = await Promise.all([searchSpaces(filters), getFavoriteIds(user?.id)]);
  const page = filters.page ?? 1;
  const preset = matchPreset(filters);
  const women = preset?.tone === "women";
  const chips = buildFilterChips(filters);
  const filterCount = activeFilterCount(filters);

  return (
    <div className="pb-16">
      <header className={cn("border-b", women ? "border-women/20 bg-women-soft" : "bg-background")}>
        <div className="container-page space-y-3 py-8 md:py-10">
          {preset && <p className={cn("eyebrow", women ? "text-women-foreground" : "text-primary")}>{PAGE_NAMES.explore}</p>}
          <h1 className="text-4xl sm:text-5xl">{preset?.title ?? PAGE_NAMES.explore}</h1>
          <p className="max-w-3xl text-muted-foreground">
            {preset?.description ?? "Community halls, classrooms, meeting rooms and more, shared by people and organisations near you."}
          </p>
          {women && (
            <p className="flex max-w-3xl items-start gap-2 text-sm text-women-foreground">
              <BadgeCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Women-focused labels are declared by each provider. <strong className="font-semibold">Platform Verified</strong> means our
                team reviewed the provider&apos;s checklist and evidence; it is not a guarantee of safety.
              </span>
            </p>
          )}
        </div>
      </header>

      <div className="container-page space-y-6 pt-6">
        <ExploreToolbar filters={filters} />

        <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <ExploreFilterPanel filters={filters} today={todayInTimeZone()} activeCount={filterCount} />

          <div className="min-w-0 space-y-5">
            {chips.length > 0 && (
              <section aria-label="Applied filters" className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <ul className="flex flex-wrap gap-2">
                  {chips.map((chip) => (
                    <li key={chip.key}>
                      <Link
                        href={chip.href}
                        scroll={false}
                        className={cn(
                          "inline-flex h-8 items-center gap-1.5 rounded-full border pr-2 pl-3 text-sm transition-colors",
                          chip.tone === "women"
                            ? "border-women/30 bg-women-soft text-women-foreground hover:border-women"
                            : "border-foreground/15 bg-card hover:border-foreground/40",
                        )}
                      >
                        {chip.label}
                        <X className="size-3.5" aria-hidden="true" />
                        <span className="sr-only">(remove filter)</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {chips.length >= 2 && (
                  <Link href={clearFiltersHref(filters)} scroll={false} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                    Clear all
                  </Link>
                )}
              </section>
            )}

            <FormAlert message={outcome.error} />

            {!outcome.error && outcome.total > 0 && (
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {pluralize(outcome.total, "space")} found{filters.q ? ` for “${filters.q}”` : ""}
              </p>
            )}

            {outcome.results.length > 0 ? (
              <>
                <SpaceCardGrid>
                  {outcome.results.map((space, i) => (
                    <SpaceCard key={space.id} space={space} favorited={favoriteIds.has(space.id)} signedIn={Boolean(user)} eager={i < 3} />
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
                      : filterCount > 0
                        ? "Try removing a filter above, searching a nearby neighbourhood, or choosing a different date."
                        : "Try a different word or a nearby neighbourhood."
                  }
                  action={
                    <>
                      {(page > 1 || filterCount > 0) && (
                        <Button asChild variant="outline">
                          <Link href={page > 1 ? exploreHref(filters, { page: null }) : clearFiltersHref(filters)}>
                            {page > 1 ? "First page" : "Clear all filters"}
                          </Link>
                        </Button>
                      )}
                      <Button asChild>
                        <Link href={listSpaceHref(Boolean(user))}>{PAGE_NAMES.listSpace}</Link>
                      </Button>
                    </>
                  }
                />
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
