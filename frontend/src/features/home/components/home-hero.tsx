import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PHOTOS } from "@/assets/photos";
import { Button } from "@/components/ui/button";
import { HeroSearch } from "@/features/discovery/components/hero-search";
import { PAGE_NAMES, ROUTES, listSpaceHref } from "@/lib/navigation";

/**
 * Copy on the left, one large photograph running to the right edge of the
 * window, and the search panel bridging the two. In reading order the search
 * comes before the photo, so phones reach it first.
 */
export function HomeHero({ signedIn }: { signedIn: boolean }) {
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden lg:pb-14">
      <div className="container-page relative z-10">
        <div className="space-y-6 pt-10 pb-8 sm:pt-14 lg:flex lg:min-h-[33rem] lg:w-[46%] lg:flex-col lg:justify-center lg:py-16 lg:pr-6">
          <h1 id="hero-heading" className="text-display text-balance">
            Unused spaces, opened up for <em className="text-primary">community</em> good.
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-foreground/75">
            Find a hall, classroom or meeting room for your workshop, training or self-help group, or share a space you aren&apos;t using.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild size="lg" className="h-12 px-6 text-base">
              <Link href={ROUTES.explore}>
                {PAGE_NAMES.explore} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 px-6 text-base">
              <Link href={listSpaceHref(signedIn)}>{PAGE_NAMES.listSpace}</Link>
            </Button>
          </div>
        </div>
        <div className="pb-8 lg:max-w-5xl lg:pb-0">
          <HeroSearch />
        </div>
      </div>
      <div className="relative aspect-[4/3] bg-muted sm:aspect-[16/9] lg:absolute lg:inset-y-0 lg:right-0 lg:bottom-24 lg:aspect-auto lg:w-[51%] lg:overflow-hidden lg:rounded-bl-lg">
        <Image
          src={PHOTOS.womenMeeting.src}
          alt={PHOTOS.womenMeeting.alt}
          fill
          preload
          fetchPriority="high"
          placeholder="blur"
          sizes="(min-width: 1024px) 51vw, 100vw"
          className="object-cover object-[60%_40%]"
        />
      </div>
    </section>
  );
}
