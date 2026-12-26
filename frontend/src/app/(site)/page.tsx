import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PHOTOS } from "@/assets/photos";
import { Button } from "@/components/ui/button";
import { getFavoriteIds } from "@/features/favorites/queries";
import { CommunityStories } from "@/features/home/components/community-stories";
import { FeaturedSpaces } from "@/features/home/components/featured-spaces";
import { HomeHero } from "@/features/home/components/home-hero";
import { ImpactSection } from "@/features/home/components/impact-section";
import { SpaceTypeGrid } from "@/features/home/components/space-type-grid";
import { WomenSpacesSection } from "@/features/home/components/women-spaces-section";
import { getCommunityImpact } from "@/features/impact/queries";
import { getFeaturedSpaces, getWomenFriendlySpaces } from "@/features/spaces/queries";
import { getSessionUser } from "@/lib/auth";
import { PAGE_NAMES, ROUTES, listSpaceHref, registerOrganisationHref } from "@/lib/navigation";

const STEPS = [
  { title: "Discover", text: "Search by activity, neighbourhood, capacity and price." },
  { title: "Request", text: "Pick a free slot in the calendar and describe your activity." },
  { title: "Meet", text: "Once the provider accepts, the time is yours. No double bookings." },
];

export default async function HomePage() {
  const user = await getSessionUser();
  const signedIn = Boolean(user);
  const [featured, women, impact, favoriteIds] = await Promise.all([
    getFeaturedSpaces(6),
    getWomenFriendlySpaces(3),
    getCommunityImpact(),
    getFavoriteIds(user?.id),
  ]);

  return (
    <>
      <HomeHero signedIn={signedIn} />
      <FeaturedSpaces spaces={featured} favoriteIds={favoriteIds} signedIn={signedIn} />
      <div className="border-t bg-card">
        <SpaceTypeGrid />
      </div>
      <CommunityStories />
      <WomenSpacesSection spaces={women} favoriteIds={favoriteIds} signedIn={signedIn} />

      <section aria-labelledby="how-heading" className="container-page py-14 md:py-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 id="how-heading" className="text-section">{PAGE_NAMES.howItWorks}</h2>
          <Link href={ROUTES.howItWorks} className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline">
            Read the full guide <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <ol className="grid gap-8 md:grid-cols-3 md:gap-12">
          {STEPS.map((step, i) => (
            <li key={step.title} className="border-t-2 border-primary pt-4">
              <h3 className="font-heading text-2xl font-normal">
                {i + 1}. {step.title}
              </h3>
              <p className="mt-1.5 text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <ImpactSection impact={impact} />

      {/* Provider invitation over a full-width photo of an ordinary, empty community room. */}
      <section aria-labelledby="share-heading" className="relative flex min-h-[30rem] items-end md:min-h-[36rem] md:items-center">
        <Image
          src={PHOTOS.communityMeetingPlace.src}
          alt={PHOTOS.communityMeetingPlace.alt}
          fill
          placeholder="blur"
          sizes="100vw"
          className="object-cover"
        />
        <div className="container-page relative py-8 md:py-12">
          <div className="max-w-xl space-y-5 rounded-lg bg-background p-6 sm:p-10">
            <h2 id="share-heading" className="text-section text-balance">Have a space that sits empty?</h2>
            <p className="text-lg leading-relaxed text-foreground/80">
              Set your own opening times, price and house rules, or make it free. You approve every request yourself.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href={listSpaceHref(signedIn)}>{PAGE_NAMES.listSpace}</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href={registerOrganisationHref(signedIn)}>{PAGE_NAMES.registerOrganisation}</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
