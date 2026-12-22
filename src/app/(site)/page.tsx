import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Building,
  CalendarCheck,
  GraduationCap,
  HandCoins,
  HeartHandshake,
  Home,
  Landmark,
  MessageSquareMore,
  Mic2,
  School,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  TreePine,
  Users,
  Warehouse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { HeroSearch } from "@/features/discovery/components/hero-search";
import { SpaceCard, SpaceCardGrid } from "@/features/spaces/components/space-card";
import { getFeaturedSpaces, getPlatformStats, getWomenFriendlySpaces } from "@/features/spaces/queries";
import { getFavoriteIds } from "@/features/favorites/queries";
import { getSessionUser } from "@/lib/auth";
import { CATEGORY_LABELS } from "@/lib/constants";
import type { SpaceCategory } from "@/types/app";

const categories: { value: SpaceCategory; icon: typeof Home; blurb: string }[] = [
  { value: "community_hall", icon: Landmark, blurb: "Events, meetings & gatherings" },
  { value: "classroom", icon: School, blurb: "Classes, tutoring & training" },
  { value: "meeting_room", icon: MessageSquareMore, blurb: "Small groups & planning" },
  { value: "auditorium", icon: Mic2, blurb: "Talks, screenings & shows" },
  { value: "workshop_space", icon: Warehouse, blurb: "Hands-on skills & making" },
  { value: "office_space", icon: Building, blurb: "Co-working & incubation" },
  { value: "open_ground", icon: TreePine, blurb: "Outdoor camps & sports" },
  { value: "library", icon: BookOpen, blurb: "Study circles & reading" },
];

export default async function HomePage() {
  const user = await getSessionUser();
  const [featured, women, stats, favoriteIds] = await Promise.all([
    getFeaturedSpaces(6),
    getWomenFriendlySpaces(3),
    getPlatformStats(),
    getFavoriteIds(user?.id),
  ]);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_85%_-10%,var(--accent),transparent),radial-gradient(40rem_24rem_at_0%_110%,var(--marigold-soft),transparent)]" />
        <div className="container-page grid items-center gap-12 py-16 md:py-24 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-7">
            <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <Sparkles className="size-3.5 text-marigold" aria-hidden="true" /> Free & affordable spaces for community good
            </span>
            <h1 className="text-4xl leading-[1.08] font-semibold text-balance sm:text-5xl lg:text-6xl">
              Unused spaces, opened up for <span className="text-primary italic">community</span> good.
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              Find halls, classrooms and meeting rooms for your workshop, training or self-help group meeting, or share
              a space you aren&apos;t using with NGOs, grassroots groups and neighbours.
            </p>
            <HeroSearch />
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-11 px-5">
                <Link href="/explore">
                  Explore spaces <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 px-5">
                <Link href={user ? "/dashboard/spaces/new" : "/register?as=owner"}>List your space</Link>
              </Button>
            </div>
          </div>
          <HeroIllustration />
        </div>
      </section>

      {/* Impact numbers (real data) */}
      <section aria-labelledby="impact-heading" className="border-b bg-card">
        <h2 id="impact-heading" className="sr-only">Platform at a glance</h2>
        <dl className="container-page grid grid-cols-2 gap-6 py-8 text-center md:grid-cols-4">
          {[
            { label: "Spaces listed", value: stats.publishedSpaces },
            { label: "Free spaces", value: stats.freeSpaces },
            { label: "Women-friendly spaces", value: stats.womenFriendlySpaces },
            { label: "Cities", value: stats.cities },
          ].map((s) => (
            <div key={s.label}>
              <dt className="text-sm text-muted-foreground">{s.label}</dt>
              <dd className="font-heading text-3xl font-semibold text-primary">{s.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* How it works */}
      <section className="container-page py-16 md:py-20" aria-labelledby="how-heading">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="how-heading" className="text-3xl font-semibold sm:text-4xl">How it works</h2>
          <p className="mt-3 text-muted-foreground">Three simple steps, with the space owner in control of every booking.</p>
        </div>
        <ol className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            { icon: Search, title: "Discover", text: "Search by activity, neighbourhood, capacity, price and women-focused facilities." },
            { icon: CalendarCheck, title: "Request", text: "Pick an available date and time, tell the owner about your activity and expected attendees." },
            { icon: HeartHandshake, title: "Meet & run your programme", text: "The owner accepts or responds. Accepted bookings reserve the slot. No double bookings." },
          ].map((step, i) => (
            <li key={step.title} className="relative rounded-2xl border bg-card p-6">
              <span className="absolute top-6 right-6 font-heading text-4xl font-semibold text-muted">{i + 1}</span>
              <div className="mb-4 grid size-11 place-items-center rounded-xl bg-accent text-accent-foreground">
                <step.icon className="size-5" aria-hidden="true" />
              </div>
              <h3 className="font-sans text-lg font-semibold tracking-normal">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 text-center">
          <Button asChild variant="link">
            <Link href="/how-it-works">
              Read the full guide <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>

      {/* Categories */}
      <section className="border-y bg-secondary/40 py-16 md:py-20" aria-labelledby="categories-heading">
        <div className="container-page">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 id="categories-heading" className="text-3xl font-semibold sm:text-4xl">Spaces for every kind of activity</h2>
              <p className="mt-2 text-muted-foreground">From a corner classroom to a full auditorium.</p>
            </div>
            <Button asChild variant="outline">
              <Link href="/explore">See all spaces</Link>
            </Button>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">
            {categories.map((c) => (
              <Link
                key={c.value}
                href={`/explore?category=${c.value}`}
                className="group rounded-2xl border bg-card p-5 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm"
              >
                <c.icon className="size-6 text-primary" aria-hidden="true" />
                <div className="mt-4 font-medium">{CATEGORY_LABELS[c.value]}</div>
                <div className="mt-1 text-sm text-muted-foreground">{c.blurb}</div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Women-friendly highlights */}
      <section className="container-page py-16 md:py-20" aria-labelledby="women-heading">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div className="space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-women-soft px-3 py-1 text-xs font-semibold text-women-foreground">
              <HeartHandshake className="size-3.5" aria-hidden="true" /> Women-focused discovery
            </span>
            <h2 id="women-heading" className="text-3xl font-semibold sm:text-4xl">Safe, comfortable spaces for women-led programmes</h2>
            <p className="text-muted-foreground">
              Filter for women-friendly and women-only spaces, washrooms, childcare, menstrual hygiene supplies, privacy
              and security, and find spaces suited to skill development, financial literacy, vocational training,
              entrepreneurship and self-help group meetings.
            </p>
            <ul className="grid gap-2 text-sm sm:grid-cols-2">
              {["Women-only & women-friendly labels", "Women-led provider indicator", "Childcare & washroom filters", "Privacy & security details"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-women" aria-hidden="true" /> {t}
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">
              Labels are provided by space owners. They are marked &quot;verified&quot; only after review by the platform.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild className="bg-women text-white hover:bg-women/90">
                <Link href="/explore?collection=women">Browse women-friendly spaces</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/explore?collection=women-ngo">For NGOs working with women</Link>
              </Button>
            </div>
          </div>
          {women.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {women.map((space) => (
                <SpaceCard key={space.id} space={space} favorited={favoriteIds.has(space.id)} signedIn={Boolean(user)} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={HeartHandshake}
              title="Women-friendly spaces will appear here"
              description="No space has been listed as women-friendly yet. If you can offer a safe, comfortable space for women's programmes, list it today."
              action={
                <Button asChild>
                  <Link href={user ? "/dashboard/spaces/new" : "/register?as=owner"}>List a space</Link>
                </Button>
              }
            />
          )}
        </div>
      </section>

      {/* Featured (real listings) */}
      <section className="border-t bg-card py-16 md:py-20" aria-labelledby="featured-heading">
        <div className="container-page">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 id="featured-heading" className="text-3xl font-semibold sm:text-4xl">Recently listed spaces</h2>
              <p className="mt-2 text-muted-foreground">Real spaces shared by people and organizations in the community.</p>
            </div>
            {featured.length > 0 && (
              <Button asChild variant="outline">
                <Link href="/explore">
                  Explore all <ArrowRight />
                </Link>
              </Button>
            )}
          </div>
          <div className="mt-10">
            {featured.length > 0 ? (
              <SpaceCardGrid>
                {featured.map((space, i) => (
                  <SpaceCard key={space.id} space={space} favorited={favoriteIds.has(space.id)} signedIn={Boolean(user)} priority={i < 3} />
                ))}
              </SpaceCardGrid>
            ) : (
              <EmptyState
                icon={Warehouse}
                title="No spaces listed yet"
                description="Be the first to open up a space for your community. Listing is free, and you decide who uses it and when."
                action={
                  <Button asChild>
                    <Link href={user ? "/dashboard/spaces/new" : "/register?as=owner"}>List the first space</Link>
                  </Button>
                }
              />
            )}
          </div>
        </div>
      </section>

      {/* Community impact */}
      <section className="container-page py-16 md:py-20" aria-labelledby="community-heading">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="community-heading" className="text-3xl font-semibold sm:text-4xl">Built for the people doing the work</h2>
          <p className="mt-3 text-muted-foreground">
            Every idle hall or classroom can host a literacy class, a health camp or a group of women starting a business.
          </p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: HandCoins, title: "NGOs & grassroots groups", text: "Run programmes without the cost of commercial venues." },
            { icon: Users, title: "Self-help groups", text: "Find a regular, nearby place for meetings and savings circles." },
            { icon: GraduationCap, title: "Students & colleges", text: "Host study circles, clubs and skill workshops." },
            { icon: Store, title: "Housing societies & owners", text: "Put community halls and spare rooms to good use, on your terms." },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border bg-card p-6">
              <item.icon className="size-6 text-marigold" aria-hidden="true" />
              <h3 className="mt-4 font-sans text-base font-semibold tracking-normal">{item.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="container-page pb-20">
        <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-12 text-primary-foreground sm:px-12">
          <div aria-hidden="true" className="absolute -top-20 -right-20 size-72 rounded-full bg-white/10" />
          <div aria-hidden="true" className="absolute -bottom-24 left-1/3 size-56 rounded-full bg-marigold/30" />
          <div className="relative max-w-2xl space-y-4">
            <h2 className="text-3xl font-semibold sm:text-4xl">Have a space that sits empty?</h2>
            <p className="text-primary-foreground/85">
              List it in minutes. Set your own availability, pricing (or make it free) and usage rules, and approve every
              request yourself.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button asChild size="lg" variant="secondary" className="h-11 px-5">
                <Link href={user ? "/dashboard/spaces/new" : "/register?as=owner"}>List your space</Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="h-11 px-5 text-primary-foreground hover:bg-white/10 hover:text-primary-foreground">
                <Link href="/register?as=organization">Register an organization</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/** Decorative illustration (no fake listings). */
function HeroIllustration() {
  return (
    <div aria-hidden="true" className="relative mx-auto hidden aspect-square w-full max-w-md lg:block">
      <div className="absolute inset-6 rotate-3 rounded-[2rem] bg-accent" />
      <div className="absolute inset-6 -rotate-2 rounded-[2rem] border bg-card shadow-xl">
        <svg viewBox="0 0 400 400" className="size-full p-8">
          <rect x="40" y="170" width="320" height="170" rx="18" fill="var(--secondary)" />
          <path d="M30 180 200 70l170 110" fill="none" stroke="var(--primary)" strokeWidth="14" strokeLinejoin="round" />
          <rect x="165" y="230" width="70" height="110" rx="10" fill="var(--primary)" />
          <circle cx="222" cy="290" r="5" fill="var(--marigold)" />
          <rect x="75" y="215" width="60" height="50" rx="8" fill="var(--accent)" stroke="var(--primary)" strokeWidth="4" />
          <rect x="265" y="215" width="60" height="50" rx="8" fill="var(--accent)" stroke="var(--primary)" strokeWidth="4" />
          {[90, 130, 270, 310].map((cx, i) => (
            <g key={cx}>
              <circle cx={cx} cy="365" r="13" fill={i % 2 ? "var(--women)" : "var(--marigold)"} />
              <path d={`M${cx - 18} 400 q18 -34 36 0`} fill={i % 2 ? "var(--women)" : "var(--marigold)"} />
            </g>
          ))}
        </svg>
      </div>
      <div className="absolute -bottom-2 -left-4 flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm shadow-lg">
        <CalendarCheck className="size-4 text-success" /> Booking accepted
      </div>
      <div className="absolute top-10 -right-4 flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm shadow-lg">
        <HeartHandshake className="size-4 text-women" /> Women-friendly
      </div>
    </div>
  );
}
