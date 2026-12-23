import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PHOTOS } from "@/assets/photos";
import { Button } from "@/components/ui/button";
import { HeroSearch } from "@/features/discovery/components/hero-search";
import { PAGE_NAMES, ROUTES, listSpaceHref } from "@/lib/navigation";

export interface HomeStats {
  publishedSpaces: number;
  freeSpaces: number;
  womenFriendlySpaces: number;
  cities: number;
}

/**
 * Asymmetric hero: copy, search and calls to action on the left; two real
 * photographs on the right. Search comes before the photos in the reading
 * order, so on phones it is reached first.
 */
export function HomeHero({ signedIn, stats }: { signedIn: boolean; stats: HomeStats }) {
  // Only real, non-zero numbers are shown.
  const figures = [
    { label: "spaces listed", value: stats.publishedSpaces },
    { label: "free to use", value: stats.freeSpaces },
    { label: "women-friendly", value: stats.womenFriendlySpaces },
    { label: stats.cities === 1 ? "city" : "cities", value: stats.cities },
  ].filter((f) => f.value > 0);

  return (
    <section aria-labelledby="hero-heading" className="border-b">
      <div className="container-page grid gap-10 pt-8 pb-12 sm:pt-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-16 lg:pt-16 lg:pb-20">
        <div className="space-y-7">
          <p className="eyebrow text-primary">Free and affordable community spaces</p>
          <h1 id="hero-heading" className="text-display text-balance">
            Unused spaces, opened up for <em className="text-primary">community</em> good.
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-foreground/75">
            Find a hall, classroom or meeting room for your workshop, training or self-help group, or share a space you aren&apos;t
            using with NGOs, grassroots groups and neighbours.
          </p>
          <HeroSearch />
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link href={ROUTES.explore}>
                {PAGE_NAMES.explore} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={listSpaceHref(signedIn)}>{PAGE_NAMES.listSpace}</Link>
            </Button>
          </div>
          {figures.length > 0 && (
            <dl className="flex flex-wrap gap-x-8 gap-y-3 border-t pt-6">
              {figures.map((f) => (
                <div key={f.label} className="flex items-baseline gap-2">
                  <dd className="order-first font-heading text-3xl leading-none text-primary">{f.value}</dd>
                  <dt className="text-sm text-muted-foreground">{f.label}</dt>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="relative">
          <figure className="relative ml-auto w-full lg:w-[86%]">
            <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted sm:aspect-[16/10] lg:aspect-[4/5]">
              <Image
                src={PHOTOS.heroGroupWork.src}
                alt={PHOTOS.heroGroupWork.alt}
                fill
                preload
                fetchPriority="high"
                placeholder="blur"
                sizes="(min-width: 1280px) 520px, (min-width: 1024px) 40vw, 100vw"
                className="object-cover"
              />
            </div>
          </figure>
          {/* Overlaps the lower-left corner of the main photo; the caption sits beside it, below the main photo. */}
          <figure className="absolute bottom-0 left-0 hidden w-[40%] lg:block">
            <div className="relative aspect-square overflow-hidden rounded-lg border-[6px] border-background bg-muted">
              <Image
                src={PHOTOS.heroSelfHelpGroup.src}
                alt={PHOTOS.heroSelfHelpGroup.alt}
                fill
                placeholder="blur"
                sizes="(min-width: 1280px) 260px, 20vw"
                className="object-cover object-[50%_35%]"
              />
            </div>
          </figure>
          <p className="mt-3 text-sm text-muted-foreground lg:mt-4 lg:ml-auto lg:min-h-24 lg:w-[52%] lg:text-right">
            Workshops, classes and self-help groups, in rooms that would otherwise sit empty.
          </p>
        </div>
      </div>
    </section>
  );
}
