import type { Metadata } from "next";
import Link from "next/link";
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
  { title: "Set availability", text: "Add the dates and time slots when the space can be used, and block days or hours when it can't." },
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
    <div className="container-page space-y-16 py-14 md:space-y-24 md:py-20">
      <header className="max-w-3xl space-y-4">
        <p className="eyebrow text-primary">Sharing spaces, fairly</p>
        <h1 className="text-display">{PAGE_NAMES.howItWorks}</h1>
        <p className="text-lg leading-relaxed text-foreground/75">
          A simple, fair way to share unused spaces. One account lets you look for spaces and list your own.
        </p>
      </header>

      <div className="grid gap-14 lg:grid-cols-2 lg:gap-16">
        <StepSection id="seekers" title="Looking for a space" steps={seekerSteps} />
        <StepSection id="providers" title="Sharing a space" steps={providerSteps} />
      </div>

      <section aria-labelledby="statuses" className="space-y-8">
        <h2 id="statuses" className="text-section">Booking statuses</h2>
        <dl className="grid gap-x-8 gap-y-6 border-t pt-8 sm:grid-cols-2 lg:grid-cols-4">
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

      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="trust" className="space-y-3 rounded-lg border-l-2 border-women bg-women-soft/60 p-6 sm:p-8">
          <p className="eyebrow text-women-foreground">Women-focused labels</p>
          <h2 id="trust" className="text-2xl text-balance sm:text-3xl">{PAGE_NAMES.womenFriendly} and {PAGE_NAMES.womenOnly}</h2>
          <p className="leading-relaxed text-foreground/80">
            Providers can describe facilities such as washrooms, childcare, menstrual hygiene supplies and privacy and security measures,
            and say whether the space is women-friendly, women-only or offered by a women-led provider. These details are declared by the
            provider. A space shows Platform Verified only after our team has reviewed the
            provider&apos;s checklist and evidence, and a review is not a guarantee of safety.
          </p>
        </section>
        <section aria-labelledby="privacy" className="space-y-3 rounded-lg border-l-2 border-primary bg-secondary p-6 sm:p-8">
          <p className="eyebrow text-accent-foreground">Privacy and fairness</p>
          <h2 id="privacy" className="text-2xl sm:text-3xl">Your details stay yours</h2>
          <ul className="list-disc space-y-1.5 pl-5 leading-relaxed text-foreground/80">
            <li>Personal phone numbers and emails are only shared between people with an active booking request.</li>
            <li>The database itself prevents two accepted bookings from overlapping.</li>
            <li>All times are shown in the space&apos;s local time zone.</li>
          </ul>
        </section>
      </div>

      <div className="flex flex-wrap gap-3 border-t pt-10">
        <Button asChild size="lg">
          <Link href={ROUTES.explore}>{PAGE_NAMES.explore}</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href={listSpaceHref(false)}>{PAGE_NAMES.listSpace}</Link>
        </Button>
      </div>
    </div>
  );
}

function StepSection({ id, title, steps }: { id: string; title: string; steps: typeof seekerSteps }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-section">{title}</h2>
      <ol className="mt-6 divide-y border-y">
        {steps.map((s, i) => (
          <li key={s.title} className="grid grid-cols-[2.5rem_1fr] gap-3 py-5">
            <span aria-hidden="true" className="font-heading text-3xl leading-none text-primary/70">
              {i + 1}
            </span>
            <div>
              <h3 className="font-semibold">
                <span className="sr-only">Step {i + 1}: </span>
                {s.title}
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
