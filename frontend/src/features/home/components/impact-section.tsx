import type { CommunityImpact } from "@/features/impact/queries";

/**
 * Community Impact. Real totals only. A figure that is still zero says what
 * will make it grow instead of showing a decorative "0".
 */
export function ImpactSection({ impact }: { impact: CommunityImpact | null }) {
  if (!impact) return null;
  const figures = [
    { value: impact.spacesShared, label: "Spaces shared", note: "Approved listings open to the community today.", empty: "The first approved listing will be counted here." },
    { value: impact.organizationsSupported, label: "Organisations supported", note: "Organisations sharing a space or with an accepted booking.", empty: "Organisations are counted once they share or book a space." },
    { value: impact.programmesHosted, label: "Community programmes hosted", note: "Community programmes the provider confirmed took place.", empty: "Programmes are counted after a provider confirms they took place." },
    { value: impact.peopleReached, label: "People reached", note: "Attendance recorded by providers, not expected numbers.", empty: "Counted from the attendance providers record afterwards." },
  ];
  return (
    <section aria-labelledby="impact-heading" className="bg-forest text-forest-foreground">
      <div className="container-page grid gap-10 py-14 md:py-20 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-16">
        <div className="space-y-4">
          <h2 id="impact-heading" className="text-section">Community Impact</h2>
          <p className="max-w-sm leading-relaxed text-forest-foreground/80">
            What sharing has made possible so far, counted from real listings and completed bookings.
          </p>
        </div>
        <dl className="grid gap-x-10 sm:grid-cols-2">
          {figures.map((f) => (
            <div key={f.label} className="flex flex-col border-t border-forest-foreground/20 py-6">
              <dt className="order-2 mt-2 font-semibold">{f.label}</dt>
              <dd className="order-1 font-heading text-5xl leading-none tabular-nums md:text-6xl">
                {f.value > 0 ? new Intl.NumberFormat("en-IN").format(f.value) : <span className="text-3xl text-forest-foreground/70 md:text-4xl">Just starting</span>}
              </dd>
              <dd className="order-3 mt-1 text-sm text-forest-foreground/75">{f.value > 0 ? f.note : f.empty}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
