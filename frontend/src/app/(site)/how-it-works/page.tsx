import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PHOTOS } from "@/assets/photos";
import { Ban, CheckCircle2, Clock3, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PAGE_NAMES, ROUTES, listSpaceHref } from "@/lib/navigation";

export const metadata: Metadata = { title: PAGE_NAMES.howItWorks };

const seekerSteps = [
  { title: "Find a space", text: "Search by activity, city or neighbourhood. Filter by capacity, price, facilities, availability and women-focused features." },
  { title: "Choose a time", text: "Each listing shows the dates and times it is open. Times already booked or blocked are not offered." },
  { title: "Send a request", text: "Describe your activity, expected attendees and any resources you need. You can book for yourself or for an organisation you belong to." },
  { title: "Get a decision", text: "Follow the status in My Requests. Once accepted, the time slot is reserved for you and the provider's contact details become visible." },
];

const providerSteps = [
  { title: "List your space", text: "Add a description, location, capacity, facilities, resources, photos, usage rules and pricing (free, discounted or paid)." },
  { title: "Get approved", text: "Add photos and opening times, then submit the listing. The platform team reviews it before it becomes public." },
  { title: "Set availability", text: "Open dates and time slots in your calendar, and block days or hours when the space can't be used." },
  { title: "Review requests", text: "See who is asking, for what purpose, how many people and which resources, then accept or reject with a message." },
  { title: "Work as an organisation", text: "NGOs, colleges and housing societies can register an organisation and let several members manage its spaces." },
];

const statuses = [
  { icon: Clock3, label: "Pending", text: "Waiting for the provider. Pending requests do not reserve the time." },
  { icon: CheckCircle2, label: "Accepted", text: "Confirmed. The slot is reserved and no one else can be accepted for an overlapping time." },
  { icon: XCircle, label: "Rejected", text: "Declined by the provider, often with a message explaining why." },
  { icon: Ban, label: "Cancelled", text: "Withdrawn by the requester, or cancelled by the provider with a reason. The slot becomes free again." },
];

export default function HowItWorksPage() {
  return (
    <div className="pb-12 md:pb-16">
      <header className="container-page grid gap-5 pt-8 pb-8 md:pt-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-end">
        <h1 className="text-display">{PAGE_NAMES.howItWorks}</h1>
        <p className="leading-relaxed text-foreground/75 sm:text-lg">
          A simple, fair way to share unused spaces. One account lets you look for spaces and list your own.
        </p>
      </header>
      <div className="relative aspect-[4/3] bg-muted sm:aspect-[21/9] lg:aspect-[7/2]">
        <Image src={PHOTOS.eveningWorkshop.src} alt={PHOTOS.eveningWorkshop.alt} fill preload placeholder="blur" sizes="100vw" className="object-cover object-[50%_45%]" />
      </div>

      {/* Two journeys told differently: seekers as a row of steps, providers as a list beside their heading. */}
      <section aria-labelledby="seekers" className="container-page section-y">
        <h2 id="seekers" className="text-section">Looking for a space</h2>
        <ol className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
          {seekerSteps.map((s, i) => (
            <li key={s.title} className="border-t border-foreground/20 pt-4">
              <h3 className="text-lg font-semibold">{i + 1}. {s.title}</h3>
              <p className="mt-1 leading-relaxed text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
        <Button asChild size="lg" className="mt-8">
          <Link href={ROUTES.explore}>{PAGE_NAMES.explore}</Link>
        </Button>
      </section>

      <section aria-labelledby="providers" className="border-y bg-secondary">
        <div className="container-page grid gap-8 section-y lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
          <div className="space-y-5">
            <h2 id="providers" className="text-section">Sharing a space</h2>
            <p className="max-w-sm leading-relaxed text-foreground/75">You stay in control of when your space is open, what it costs and who uses it.</p>
            <Button asChild size="lg">
              <Link href={listSpaceHref(false)}>{PAGE_NAMES.listSpace}</Link>
            </Button>
          </div>
          <ol className="divide-y divide-foreground/15 border-y border-foreground/15">
            {providerSteps.map((s, i) => (
              <li key={s.title} className="grid gap-x-6 gap-y-1 py-5 sm:grid-cols-[13rem_1fr]">
                <h3 className="font-semibold">{i + 1}. {s.title}</h3>
                <p className="leading-relaxed text-foreground/75">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="container-page space-y-10 pt-10 md:space-y-14 md:pt-16">
      <section aria-labelledby="statuses" className="space-y-5">
        <h2 id="statuses" className="text-section">Booking statuses</h2>
        <dl className="grid gap-x-8 gap-y-6 border-t pt-6 sm:grid-cols-2 lg:grid-cols-4">
          {statuses.map((s) => (
            <div key={s.label} className="space-y-2">
              <dt className="flex items-center gap-2 font-semibold">
                <s.icon className="size-5 text-primary" aria-hidden="true" /> {s.label}
              </dt>
              <dd className="text-sm leading-relaxed text-muted-foreground">{s.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-10 md:grid-cols-2">
        <section aria-labelledby="trust" className="space-y-3 border-t-2 border-women pt-5">
          <p className="eyebrow text-women-foreground">Women-focused labels</p>
          <h2 id="trust" className="text-subsection text-balance">{PAGE_NAMES.womenFriendly} and {PAGE_NAMES.womenOnly}</h2>
          <p className="leading-relaxed text-foreground/80">
            Providers can describe facilities such as washrooms, childcare, menstrual hygiene supplies and privacy and security measures,
            and say whether the space is women-friendly, women-only or offered by a women-led provider. These details are declared by the
            provider. A space shows Platform Verified only after our team has reviewed the
            provider&apos;s checklist and evidence, and a review is not a guarantee of safety.
          </p>
        </section>
        <section aria-labelledby="privacy" className="space-y-3 border-t-2 border-primary pt-5">
          <p className="eyebrow text-accent-foreground">Privacy and fairness</p>
          <h2 id="privacy" className="text-subsection">Your details stay yours</h2>
          <ul className="list-disc space-y-1.5 pl-5 leading-relaxed text-foreground/80">
            <li>Personal phone numbers and emails are only shared between people with an active booking request.</li>
            <li>The database itself prevents two accepted bookings from overlapping.</li>
            <li>All times are shown in the space&apos;s local time zone.</li>
          </ul>
        </section>
      </div>

      </div>
    </div>
  );
}
