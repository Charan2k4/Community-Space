import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PHOTOS } from "@/assets/photos";
import { EXPLORE_PRESETS, presetHref } from "@/features/discovery/presets";
import { exploreHref } from "@/features/discovery/search-params";

/** Who shared spaces are for. Every row opens Explore Spaces with matching, visible filters. */
const USES = [
  { title: "NGOs", text: "Run programmes without paying for commercial venues.", href: presetHref(EXPLORE_PRESETS.affordable) },
  { title: "Educational institutions", text: "Extra rooms for classes, study circles and student clubs.", href: exploreHref({ purpose: ["education"] }) },
  { title: "Women-led businesses", text: "A place to plan, train a team and meet customers.", href: exploreHref({ purpose: ["entrepreneurship"] }) },
  { title: "Grassroots organisations", text: "Somewhere nearby to organise, close to the people involved.", href: exploreHref({ purpose: ["meeting", "community_event"], price: ["free", "discounted", "low_cost"] }) },
  { title: "Community groups", text: "Regular meetings, celebrations and self-help groups.", href: exploreHref({ purpose: ["community_event", "self_help_group"] }) },
  { title: "Skill development programmes", text: "Tailoring, computers and vocational courses with space to practise.", href: exploreHref({ purpose: ["skill_development", "vocational_training"] }) },
  { title: "Workshops and training", text: "One-day sessions or a weekly series, with the equipment you need.", href: exploreHref({ purpose: ["workshop", "training"] }) },
];

export function CommunityStories() {
  return (
    <section aria-labelledby="uses-heading" className="container-page grid gap-10 py-16 md:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
      <div className="grid grid-cols-[1.4fr_1fr] content-start gap-3 sm:gap-4">
        <Photo photo="computerTraining" className="col-span-2 aspect-[3/2]" sizes="(min-width: 1024px) 45vw, 100vw" />
        <Photo photo="heroSelfHelpGroup" className="aspect-[4/5]" sizes="(min-width: 1024px) 26vw, 58vw" />
        <Photo photo="literacyClass" className="aspect-[3/4] self-start" sizes="(min-width: 1024px) 19vw, 42vw" />
      </div>
      <div>
        <h2 id="uses-heading" className="text-section text-balance">What a shared room makes possible</h2>
        <p className="mt-4 max-w-prose text-lg leading-relaxed text-foreground/75">
          A hall used on weekends is free all week. A classroom is empty by four. These are the people who can use them.
        </p>
        <ul className="mt-6 divide-y border-y">
          {USES.map((u) => (
            <li key={u.title}>
              <Link href={u.href} className="group flex items-center justify-between gap-4 py-4 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none">
                <span>
                  <span className="block font-heading text-2xl transition-colors group-hover:text-primary">{u.title}</span>
                  <span className="mt-0.5 block text-muted-foreground">{u.text}</span>
                </span>
                <ArrowRight
                  className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Photo({ photo, className, sizes }: { photo: keyof typeof PHOTOS; className: string; sizes: string }) {
  return (
    <div className={`relative overflow-hidden rounded-lg bg-muted ${className}`}>
      <Image src={PHOTOS[photo].src} alt={PHOTOS[photo].alt} fill placeholder="blur" sizes={sizes} className="object-cover" />
    </div>
  );
}
