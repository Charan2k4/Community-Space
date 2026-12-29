import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, HeartHandshake } from "lucide-react";
import { PHOTOS, type PhotoId } from "@/assets/photos";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { EXPLORE_PRESETS, presetHref } from "@/features/discovery/presets";
import { exploreHref } from "@/features/discovery/search-params";
import { SpaceCard, type SpaceCardData } from "@/features/spaces/components/space-card";
import { PAGE_NAMES, listSpaceHref } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { LISTINGS_UNAVAILABLE } from "./featured-spaces";

/** The description wording asked for in the student feedback. Keep as is. */
export const WOMEN_SECTION_DESCRIPTION =
  "Discover welcoming spaces for women-led initiatives, learning, entrepreneurship, skill development and community programmes.";

interface Highlight {
  title: string;
  text: string;
  photo: PhotoId;
  href: string;
  /** Terracotta marks women-led providers; berry is used for everything else women-focused. */
  accent: "women" | "women-led";
}

/** Every highlight opens Explore Spaces with real, visible filters. */
const HIGHLIGHTS: Highlight[] = [
  {
    title: "Women-led businesses",
    text: "Room to launch, sell and grow: entrepreneurship workshops, pop-ups and planning days.",
    photo: "womenLedBusiness",
    href: exploreHref({ women: ["women_friendly"], purpose: ["entrepreneurship"] }),
    accent: "women-led",
  },
  {
    title: "Skill development",
    text: "Classrooms and training rooms for tailoring, computers and vocational courses.",
    photo: "tailoringTraining",
    href: exploreHref({ women: ["women_friendly"], purpose: ["skill_development", "vocational_training"] }),
    accent: "women",
  },
  {
    title: "Community groups",
    text: "Regular, nearby places for self-help groups, savings circles and women's networks.",
    photo: "womenCommunityGroup",
    href: exploreHref({ women: ["women_friendly"], purpose: ["self_help_group", "womens_networking"] }),
    accent: "women",
  },
  {
    title: "NGO initiatives",
    text: "Free and low-cost spaces for NGOs running programmes with women.",
    photo: "learningTogether",
    href: presetHref(EXPLORE_PRESETS["women-programmes"]),
    accent: "women",
  },
];

export function WomenSpacesSection({
  spaces,
  favoriteIds,
  signedIn,
}: {
  /** Null when the listings could not be loaded. */
  spaces: SpaceCardData[] | null;
  favoriteIds: Set<string>;
  signedIn: boolean;
}) {
  // With one or two listings the heading sits beside them, so the row is never half empty.
  const few = Boolean(spaces && spaces.length > 0 && spaces.length < 3);
  return (
    <section aria-labelledby="women-heading" className="border-y bg-card">
      {/* Blush is a band at the top, not the whole section; green stays the brand colour. */}
      <div className="border-b border-women/15 bg-women-soft">
        <div className="container-page grid gap-5 py-9 md:py-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="space-y-3">
            <p className="eyebrow text-women-foreground">Women-friendly spaces</p>
            <h2 id="women-heading" className="text-section text-balance">
              Spaces That Empower Women
            </h2>
            <p className="max-w-2xl leading-relaxed text-foreground/80">{WOMEN_SECTION_DESCRIPTION}</p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Button asChild size="lg">
              <Link href={presetHref(EXPLORE_PRESETS["women-friendly"])}>
                Browse {PAGE_NAMES.womenFriendly} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={presetHref(EXPLORE_PRESETS["women-only"])}>{PAGE_NAMES.womenOnly}</Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="container-page space-y-10 section-y">
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6 lg:grid-cols-4">
          {HIGHLIGHTS.map((h) => {
            const photo = PHOTOS[h.photo];
            return (
              <li key={h.title}>
                <Link href={h.href} className="group block rounded-lg focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:outline-none">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted">
                    <Image
                      src={photo.src}
                      alt={photo.alt}
                      fill
                      placeholder="blur"
                      sizes="(min-width: 1024px) 25vw, 50vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
                    />
                  </div>
                  <div className={cn("mt-3 border-l-2 pl-3", h.accent === "women-led" ? "border-women-led" : "border-women")}>
                    <h3 className="flex items-center gap-2 text-base font-semibold">
                      {h.title}
                      <ArrowRight
                        className="size-4 -translate-x-1 text-muted-foreground opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100 motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{h.text}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className={cn("grid gap-6", few && "lg:grid-cols-3 lg:gap-5")}>
          <div className={cn("flex flex-col gap-3", few ? "lg:pr-8" : "md:flex-row md:items-end md:justify-between")}>
            <h3 className="text-subsection font-normal">Women-friendly spaces listed now</h3>
            <p className="flex max-w-md items-start gap-2 text-sm text-muted-foreground">
              <BadgeCheck className="mt-0.5 size-4 shrink-0 text-women" aria-hidden="true" />
              <span>
                Women-focused labels are declared by space providers. Platform Verified means our team reviewed the checklist and
                evidence; it is not a guarantee of safety.
              </span>
            </p>
          </div>
          {!spaces ? (
            <p role="status" className="text-muted-foreground">{LISTINGS_UNAVAILABLE}</p>
          ) : spaces.length > 0 ? (
            <ul className={cn("grid gap-5 sm:grid-cols-2", few ? "lg:col-span-2" : "lg:grid-cols-3")}>
              {spaces.map((space) => (
                <li key={space.id}>
                  <SpaceCard space={space} favorited={favoriteIds.has(space.id)} signedIn={signedIn} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={HeartHandshake}
              title="Women-friendly spaces will appear here"
              description="No space has been listed as women-friendly yet. If you can offer a welcoming space for women's programmes, list it today."
              action={
                <Button asChild>
                  <Link href={listSpaceHref(signedIn)}>{PAGE_NAMES.listSpace}</Link>
                </Button>
              }
            />
          )}
        </div>
      </div>
    </section>
  );
}
