import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpaceCard, type SpaceCardData } from "@/features/spaces/components/space-card";
import { PAGE_NAMES, ROUTES, listSpaceHref } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export const LISTINGS_UNAVAILABLE = "We could not load the listings just now. Please refresh the page in a moment.";

/**
 * Real, approved listings, newest first. With only one or two, the heading
 * sits beside them so the row is never half empty; with none, or when they
 * cannot be loaded (null), it says so.
 */
export function FeaturedSpaces({ spaces: loaded, favoriteIds, signedIn }: { spaces: SpaceCardData[] | null; favoriteIds: Set<string>; signedIn: boolean }) {
  const spaces = loaded ?? [];
  const few = spaces.length < 3;
  return (
    <section
      aria-labelledby="featured-heading"
      className={cn("container-page grid gap-8 py-14 md:py-20", few && "lg:grid-cols-3 lg:gap-5")}
    >
      <div className={cn("gap-4", few ? "space-y-4 lg:pr-8" : "flex flex-col md:flex-row md:items-end md:justify-between")}>
        <h2 id="featured-heading" className="text-section text-balance">Featured spaces</h2>
        {spaces.length > 0 ? (
          <>
            {few && <p className="leading-relaxed text-muted-foreground">Recently approved listings, open to requests now.</p>}
            <Link href={ROUTES.explore} className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline">
              See every space <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </>
        ) : (
          <p className="leading-relaxed text-muted-foreground">Approved listings appear here as soon as they are published.</p>
        )}
      </div>
      {spaces.length > 0 ? (
        <ul className={cn("grid gap-5 sm:grid-cols-2", few ? "lg:col-span-2" : "lg:grid-cols-3")}>
          {spaces.map((space) => (
            <li key={space.id} className="grid">
              <SpaceCard space={space} favorited={favoriteIds.has(space.id)} signedIn={signedIn} />
            </li>
          ))}
        </ul>
      ) : !loaded ? (
        <p role="status" className="rounded-lg border border-dashed border-foreground/25 p-6 sm:p-10 lg:col-span-2">
          {LISTINGS_UNAVAILABLE}
        </p>
      ) : (
        <div className="space-y-4 rounded-lg border border-dashed border-foreground/25 p-6 sm:p-10 lg:col-span-2">
          <p className="font-heading text-2xl">No spaces listed yet</p>
          <p className="max-w-prose text-muted-foreground">
            Be the first to open up a space for your community. Listing is free, and you decide who uses it and when.
          </p>
          <Button asChild>
            <Link href={listSpaceHref(signedIn)}>{PAGE_NAMES.listSpace}</Link>
          </Button>
        </div>
      )}
    </section>
  );
}
