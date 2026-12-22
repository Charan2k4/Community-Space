import type { Metadata } from "next";
import Link from "next/link";
import { Building2, CalendarClock, CalendarPlus, CheckCircle2, ClipboardList, Clock3, HeartHandshake, Search, ShieldCheck, Upload, XCircle, Ban } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "How it works" };

const seekerSteps = [
  { icon: Search, title: "Find a space", text: "Search by activity, city or neighbourhood. Filter by capacity, price, facilities, availability and women-focused features." },
  { icon: CalendarPlus, title: "Choose a time", text: "Each listing shows the dates and times it is open. Times already booked or blocked are not offered." },
  { icon: ClipboardList, title: "Send a request", text: "Describe your activity, expected attendees and any resources you need. You can book for yourself or for an organization you belong to." },
  { icon: CheckCircle2, title: "Get a decision", text: "Follow the status in My Requests. Once accepted, the time slot is reserved for you and the owner's contact details become visible." },
];

const providerSteps = [
  { icon: Upload, title: "List your space", text: "Add a description, location, capacity, facilities, resources, photos, usage rules and pricing (free, discounted or paid)." },
  { icon: CalendarClock, title: "Set availability", text: "Add the dates and time slots when the space can be used, and block days or hours when it can't." },
  { icon: ClipboardList, title: "Review requests", text: "See who is asking, for what purpose, how many people and which resources, then accept or reject with a message." },
  { icon: Building2, title: "Work as an organization", text: "NGOs, colleges and housing societies can create an organization profile and let several members manage its spaces." },
];

const statuses = [
  { icon: Clock3, label: "Pending", text: "Waiting for the owner. Pending requests do not reserve the time." },
  { icon: CheckCircle2, label: "Accepted", text: "Confirmed. The slot is reserved and no one else can be accepted for an overlapping time." },
  { icon: XCircle, label: "Rejected", text: "Declined by the owner, often with a message explaining why." },
  { icon: Ban, label: "Cancelled", text: "Withdrawn by the requester, or cancelled by the owner with a reason. The slot becomes free again." },
];

export default function HowItWorksPage() {
  return (
    <div className="container-page space-y-20 py-14 md:py-20">
      <header className="mx-auto max-w-3xl space-y-4 text-center">
        <h1 className="text-4xl font-semibold sm:text-5xl">How it works</h1>
        <p className="text-lg text-muted-foreground">
          A simple, fair way to share unused spaces. One account lets you both look for spaces and list your own.
        </p>
      </header>

      <StepSection title="Looking for a space" steps={seekerSteps} />
      <StepSection title="Sharing a space" steps={providerSteps} />

      <section aria-labelledby="statuses" className="rounded-3xl border bg-card p-6 sm:p-10">
        <h2 id="statuses" className="text-2xl font-semibold sm:text-3xl">Booking statuses</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {statuses.map((s) => (
            <div key={s.label} className="space-y-2">
              <s.icon className="size-6 text-primary" aria-hidden="true" />
              <h3 className="font-sans font-semibold tracking-normal">{s.label}</h3>
              <p className="text-sm text-muted-foreground">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="trust" className="grid gap-8 md:grid-cols-2">
        <div className="space-y-3 rounded-3xl bg-women-soft p-6 sm:p-8">
          <HeartHandshake className="size-7 text-women" aria-hidden="true" />
          <h2 id="trust" className="text-2xl font-semibold">Women-friendly &amp; women-only spaces</h2>
          <p className="text-sm text-women-foreground/90">
            Owners can describe facilities such as washrooms, childcare, menstrual hygiene supplies and privacy and
            security measures, and say whether the space is women-friendly, women-only or run by a women-led provider.
            These labels are self-reported until the platform verifies them, and the listing always tells you which.
          </p>
        </div>
        <div className="space-y-3 rounded-3xl bg-accent p-6 sm:p-8">
          <ShieldCheck className="size-7 text-primary" aria-hidden="true" />
          <h2 className="text-2xl font-semibold">Privacy &amp; fairness</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-accent-foreground/90">
            <li>Personal phone numbers and emails are only shared between people with an active booking request.</li>
            <li>The database itself prevents two accepted bookings from overlapping.</li>
            <li>All times are shown in the space&apos;s local time zone.</li>
          </ul>
        </div>
      </section>

      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild size="lg" className="h-11 px-5">
          <Link href="/explore">Explore spaces</Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="h-11 px-5">
          <Link href="/register">Create a free account</Link>
        </Button>
      </div>
    </div>
  );
}

function StepSection({ title, steps }: { title: string; steps: typeof seekerSteps }) {
  return (
    <section aria-label={title}>
      <h2 className="text-2xl font-semibold sm:text-3xl">{title}</h2>
      <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className="rounded-2xl border bg-card p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
                <s.icon className="size-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-medium text-muted-foreground">Step {i + 1}</span>
            </div>
            <h3 className="mt-4 font-sans font-semibold tracking-normal">{s.title}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
