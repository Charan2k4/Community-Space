import Link from "next/link";
import { ArrowRight, Warehouse } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { getFavoriteIds } from "@/features/favorites/queries";
import { HomeHero } from "@/features/home/components/home-hero";
import { SpaceTypeGrid } from "@/features/home/components/space-type-grid";
import { WomenSpacesSection } from "@/features/home/components/women-spaces-section";
import { SpaceCard, SpaceCardGrid } from "@/features/spaces/components/space-card";
import { getFeaturedSpaces, getPlatformStats, getWomenFriendlySpaces } from "@/features/spaces/queries";
import { getSessionUser } from "@/lib/auth";
import { PAGE_NAMES, ROUTES, listSpaceHref, registerOrganisationHref } from "@/lib/navigation";

const STEPS = [
  { title: "Discover", text: "Search by activity, neighbourhood, capacity, price and women-focused facilities." },
  { title: "Request", text: "Choose an available date and time, and tell the provider about your activity and attendees." },
  { title: "Meet", text: "The provider accepts or replies. An accepted booking reserves the slot, so there are no double bookings." },
];

const AUDIENCES = [
  { title: "NGOs and grassroots groups", text: "Run programmes without the cost of commercial venues." },
  { title: "Self-help groups", text: "A regular, nearby place for meetings and savings circles." },
  { title: "Students and colleges", text: "Study circles, clubs and skill workshops." },
  { title: "Housing societies and owners", text: "Put halls and spare rooms to good use, on your terms." },
];

export default async function HomePage() {
  const user = await getSessionUser();
  const signedIn = Boolean(user);
  const [featured, women, stats, favoriteIds] = await Promise.all([
    getFeaturedSpaces(6),
    getWomenFriendlySpaces(3),
    getPlatformStats(),
    getFavoriteIds(user?.id),
  ]);

  return (
    <>
      <HomeHero signedIn={signedIn} stats={stats} />

      <SpaceTypeGrid />

      <WomenSpacesSection spaces={women} favoriteIds={favoriteIds} signedIn={signedIn} />

      {/* How it works: a numbered timeline, not three identical cards */}
      <section aria-labelledby="how-heading" className="container-page grid gap-10 py-16 md:py-24 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="space-y-4">
          <p className="eyebrow text-primary">{PAGE_NAMES.howItWorks}</p>
          <h2 id="how-heading" className="text-section text-balance">
            Three steps, with the provider in control of every booking
          </h2>
          <Link href={ROUTES.howItWorks} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
            Read the full guide <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <ol className="divide-y border-y">
          {STEPS.map((step, i) => (
            <li key={step.title} className="grid grid-cols-[3rem_1fr] gap-4 py-6 sm:grid-cols-[4rem_1fr]">
              <span aria-hidden="true" className="font-heading text-4xl leading-none text-primary/70">
                {i + 1}
              </span>
              <div>
                <h3 className="text-lg font-semibold">
                  <span className="sr-only">Step {i + 1}: </span>
                  {step.title}
                </h3>
                <p className="mt-1 text-muted-foreground">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Recently listed (real listings) */}
      <section aria-labelledby="featured-heading" className="border-t bg-card py-16 md:py-24">
        <div className="container-page">
          <div className="mb-8 flex flex-col gap-4 md:mb-10 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl space-y-3">
              <p className="eyebrow text-primary">New on the platform</p>
              <h2 id="featured-heading" className="text-section">
                Recently listed spaces
              </h2>
            </div>
            {featured.length > 0 && (
              <Link href={ROUTES.explore} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
                {PAGE_NAMES.explore} <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            )}
          </div>
          {featured.length > 0 ? (
            <SpaceCardGrid>
              {featured.map((space) => (
                <SpaceCard key={space.id} space={space} favorited={favoriteIds.has(space.id)} signedIn={signedIn} />
              ))}
            </SpaceCardGrid>
          ) : (
            <EmptyState
              icon={Warehouse}
              title="No spaces listed yet"
              description="Be the first to open up a space for your community. Listing is free, and you decide who uses it and when."
              action={
                <Button asChild>
                  <Link href={listSpaceHref(signedIn)}>{PAGE_NAMES.listSpace}</Link>
                </Button>
              }
            />
          )}
        </div>
      </section>

      {/* Who it is for, and the provider call to action. Sage, so it reads apart from the dark footer below. */}
      <section aria-labelledby="share-heading" className="border-t bg-secondary text-secondary-foreground">
        <div className="container-page grid gap-12 py-16 md:py-24 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-5">
            <p className="eyebrow text-accent-foreground">Have a space that sits empty?</p>
            <h2 id="share-heading" className="text-section text-balance">
              Every idle hall can host a class, a health camp or a new business
            </h2>
            <p className="max-w-xl text-lg leading-relaxed text-foreground/80">
              List it in minutes. Set your own availability, pricing (or make it free) and house rules, and approve every request yourself.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button asChild size="lg">
                <Link href={listSpaceHref(signedIn)}>{PAGE_NAMES.listSpace}</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href={registerOrganisationHref(signedIn)}>{PAGE_NAMES.registerOrganisation}</Link>
              </Button>
            </div>
          </div>
          <ul className="grid content-start gap-x-8 sm:grid-cols-2">
            {AUDIENCES.map((a) => (
              <li key={a.title} className="border-t border-foreground/15 py-5">
                <h3 className="font-semibold text-foreground">{a.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{a.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
