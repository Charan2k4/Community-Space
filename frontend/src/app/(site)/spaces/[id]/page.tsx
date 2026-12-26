import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { Baby, BadgeCheck, Check, ChevronRight, Droplets, Flag, Lock, MapPin, Settings2, ShieldCheck } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ActionForm } from "@/components/common/action-form";
import { ListingStatusBadge, OrgVerificationBadge } from "@/components/common/status-badges";
import { PhotoGallery } from "@/features/spaces/components/photo-gallery";
import { WomenBadges } from "@/features/spaces/components/women-badges";
import { AvailabilityCalendar } from "@/features/availability/components/availability-calendar";
import { BookingDateProvider } from "@/features/availability/components/booking-date-context";
import { exploreHref } from "@/features/discovery/search-params";
import { sendEnquiry } from "@/features/enquiries/actions";
import { isPlatformVerified } from "@/features/verification/status";
import { BookingRequestForm } from "@/features/bookings/components/booking-request-form";
import { FavoriteButton } from "@/features/favorites/components/favorite-button";
import { getAffordabilitySettings, getManagedSpaceIds, getPublicSpace } from "@/features/spaces/queries";
import { getPublicSchedule } from "@/features/availability/queries";
import { getFavoriteIds } from "@/features/favorites/queries";
import { getMyOrganizations } from "@/features/organizations/queries";
import { getSessionUser } from "@/lib/auth";
import { isUuid } from "@/schemas/common";
import {
  CATEGORY_LABELS,
  FACILITY_LABELS,
  ORGANIZATION_TYPE_LABELS,
  PRIVACY_FEATURE_LABELS,
  PURPOSE_LABELS,
  SECURITY_FEATURE_LABELS,
  TIMEZONE_OPTIONS,
} from "@/lib/constants";
import { ACTION_LABELS, PAGE_NAMES, ROUTES } from "@/lib/navigation";
import { SCHEDULE_DAYS } from "@/lib/schedule";
import { groupPurposes } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";
import { addDaysToDate, formatDate, formatPrice, initials } from "@/lib/format";
import { profilePhotoUrl } from "@/lib/supabase/storage";
import type { SpaceWomenFeatures } from "@/types/app";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  if (!isUuid(id)) return { title: "Space not found" };
  const space = await getPublicSpace(id);
  if (!space) return { title: "Space not found" };
  return {
    title: space.space_name,
    description: `${CATEGORY_LABELS[space.category]} in ${space.neighbourhood}, ${space.city}. ${space.description.slice(0, 140)}`,
  };
}

export default async function SpaceDetailsPage({ params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [space, user] = await Promise.all([getPublicSpace(id), getSessionUser()]);
  if (!space) notFound();

  const now = new Date();
  const today = formatInTimeZone(now, space.timezone, "yyyy-MM-dd");
  const [hh, mm] = formatInTimeZone(now, space.timezone, "HH:mm").split(":").map(Number);
  const nowMinutes = hh * 60 + mm;
  const lastDate = addDaysToDate(today, SCHEDULE_DAYS);

  const [schedule, favoriteIds, memberships, managedIds, affordability] = await Promise.all([
    getPublicSchedule(space.id, today, lastDate),
    getFavoriteIds(user?.id),
    user ? getMyOrganizations(user.id) : Promise.resolve([]),
    user ? getManagedSpaceIds(user.id) : Promise.resolve([] as string[]),
    getAffordabilitySettings(),
  ]);

  const women = (Array.isArray(space.women) ? space.women[0] : space.women) as SpaceWomenFeatures | null;
  const org = space.organizations;
  const canManage = managedIds.includes(space.id);
  const isPublished = space.listing_status === "published";
  const isLowCost =
    space.pricing_type === "paid" &&
    space.price_amount !== null &&
    space.pricing_unit !== null &&
    affordability[space.pricing_unit] !== undefined &&
    Number(space.price_amount) <= affordability[space.pricing_unit];
  const timezoneLabel = TIMEZONE_OPTIONS.find((t) => t.value === space.timezone)?.label ?? space.timezone;
  const host = space.host;

  const verified = isPlatformVerified(women);
  const signInHref = `${ROUTES.login}?next=${encodeURIComponent(`/spaces/${space.id}`)}`;
  const canRequest = isPublished && !canManage;
  const priceLabel = formatPrice(space.pricing_type, space.price_amount, space.pricing_unit, space.currency);
  const priceStatus =
    space.pricing_type === "free" ? "Free" : space.pricing_type === "discounted" ? "Community rate" : isLowCost ? "Low cost" : "Paid";

  return (
    <BookingDateProvider>
      <div className="container-page pt-6 md:pt-8">
        <nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted-foreground">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href={ROUTES.explore} className="hover:text-foreground hover:underline">{PAGE_NAMES.explore}</Link>
            </li>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <li>
              <Link href={exploreHref({ category: [space.category] })} className="hover:text-foreground hover:underline">
                {CATEGORY_LABELS[space.category]}
              </Link>
            </li>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <li aria-current="page" className="min-w-0 truncate text-foreground">{space.space_name}</li>
          </ol>
        </nav>

        {!isPublished && (
          <div className="mb-5 flex flex-wrap items-center gap-2 rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-sm">
            <ListingStatusBadge status={space.listing_status} />
            <span>
              {canManage
                ? "Only you, your team and the platform team can see this listing. It becomes public once it is approved."
                : "This listing is not open for new requests."}
            </span>
          </div>
        )}

        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 space-y-3">
            {women && (
              <WomenBadges
                womenFriendly={women.women_friendly}
                womenOnly={women.women_only}
                womenLed={women.women_led_provider}
                verified={verified}
                size="md"
              />
            )}
            <h1 className="text-4xl text-balance sm:text-5xl">{space.space_name}</h1>
            <p className="flex items-center gap-1.5 text-lg text-foreground/75">
              <MapPin className="size-5 shrink-0" aria-hidden="true" /> {space.neighbourhood}, {space.city}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <FavoriteButton spaceId={space.id} initialFavorited={favoriteIds.has(space.id)} signedIn={Boolean(user)} variant="button" />
            {canManage && (
              <Button asChild variant="outline">
                <Link href={`/dashboard/spaces/${space.id}`}>
                  <Settings2 /> Manage
                </Link>
              </Button>
            )}
          </div>
        </div>

        <PhotoGallery photos={space.space_photos} name={space.space_name} />

        {/* The facts people compare, in one line under the photos. */}
        <dl className="grid grid-cols-2 border-b lg:grid-cols-4">
          <Fact term="Price" value={priceLabel} note={priceStatus === priceLabel ? undefined : priceStatus} />
          <Fact term="Capacity" value={`Up to ${space.capacity} people`} />
          <Fact term="Type" value={CATEGORY_LABELS[space.category]} />
          <Fact
            term="Offered by"
            value={
              org ? (
                <Link href={`/organizations/${org.id}`} className="underline-offset-4 hover:underline">{org.organization_name}</Link>
              ) : (
                host?.full_name || "Space provider"
              )
            }
          />
        </dl>
      </div>

      <div className="container-page grid gap-10 py-10 md:py-14 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="about" className="space-y-4">
            <h2 id="about" className="text-3xl">About this space</h2>
            <p className="max-w-[68ch] text-lg leading-relaxed whitespace-pre-line text-foreground/90">{space.description}</p>
          </section>

          {space.suitable_purposes.length > 0 && (
            <section aria-labelledby="purposes" className="space-y-4">
              <h2 id="purposes" className="text-3xl">Suitable for</h2>
              <dl className="divide-y border-y">
                {groupPurposes(space.suitable_purposes).map(({ group, purposes }) => (
                  <div key={group.id} className="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[12rem_1fr]">
                    <dt className={cn("text-sm font-semibold", group.tone === "women" && "text-women-foreground")}>{group.title}</dt>
                    <dd>
                      <ul className="flex flex-wrap gap-2">
                        {purposes.map((p) => (
                          <li
                            key={p}
                            className={cn(
                              "rounded-md border px-3 py-1 text-sm",
                              group.tone === "women" ? "border-women/30 bg-women-soft text-women-foreground" : "bg-card",
                            )}
                          >
                            {PURPOSE_LABELS[p]}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {(space.facilities.length > 0 || space.resources.length > 0) && (
            <div className="grid gap-10 sm:grid-cols-2">
              {space.facilities.length > 0 && (
                <section aria-labelledby="facilities" className="space-y-4">
                  <h2 id="facilities" className="text-3xl">Facilities</h2>
                  <ul className="space-y-2">
                    {space.facilities.map((f) => (
                      <li key={f} className="flex items-center gap-2.5">
                        <Check className="size-4 text-success" aria-hidden="true" /> {FACILITY_LABELS[f]}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {space.resources.length > 0 && (
                <section aria-labelledby="resources" className="space-y-4">
                  <h2 id="resources" className="text-3xl">Resources you can request</h2>
                  <ul className="space-y-2">
                    {space.resources.map((r) => (
                      <li key={r} className="flex items-center gap-2.5">
                        <Check className="size-4 text-success" aria-hidden="true" /> {r}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          {women && <WomenFeaturesSection women={women} />}

          <div className={cn("grid gap-10", space.usage_rules && "sm:grid-cols-2")}>
            {space.usage_rules && (
              <section aria-labelledby="rules" className="space-y-3">
                <h2 id="rules" className="text-3xl">House rules</h2>
                <p className="leading-relaxed whitespace-pre-line">{space.usage_rules}</p>
              </section>
            )}
            <section aria-labelledby="location" className="space-y-3">
              <h2 id="location" className="text-3xl">Location</h2>
              <p>
                {space.neighbourhood}, {space.city}, {space.state}
              </p>
              <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                The full address is shared once your booking is accepted.
              </p>
              <Link href={exploreHref({ location: space.city })} className="inline-block text-sm font-medium text-primary underline-offset-4 hover:underline">
                More spaces in {space.city}
              </Link>
            </section>
          </div>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start" aria-label="Request or ask">
          <div className="space-y-4 rounded-lg border bg-card p-5">
            <div>
              <p className="font-heading text-3xl">{priceLabel}</p>
              {priceStatus !== priceLabel && <p className="text-sm text-muted-foreground">{priceStatus}</p>}
            </div>
            {canManage ? (
              <>
                <p className="text-sm text-muted-foreground">You manage this listing, so you can&apos;t book it yourself.</p>
                <Button asChild className="w-full">
                  <Link href={`/dashboard/spaces/${space.id}/availability`}>Manage availability</Link>
                </Button>
              </>
            ) : canRequest ? (
              <>
                <Button asChild size="lg" className="w-full">
                  <a href="#request">Request a booking</a>
                </Button>
                <Button asChild size="lg" variant="outline" className="w-full">
                  <a href="#ask">Ask a question</a>
                </Button>
                <p className="text-sm text-muted-foreground">The provider confirms every request. Nothing is charged here.</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">This space is not accepting new requests right now.</p>
            )}
          </div>
          <div className="space-y-4 text-sm">
            {host && (
              <div className="flex items-center gap-3">
                <Avatar className="size-11">
                  <AvatarImage src={profilePhotoUrl(host.profile_photo) ?? undefined} alt="" />
                  <AvatarFallback>{initials(host.full_name)}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-semibold">{host.full_name || "Space provider"}</p>
                  <p className="text-muted-foreground">Member since {formatDate(host.member_since.slice(0, 10), "MMM yyyy")}</p>
                </div>
              </div>
            )}
            {org && (
              <div className="space-y-1.5 border-t pt-4">
                <Link href={`/organizations/${org.id}`} className="font-semibold underline-offset-4 hover:underline">{org.organization_name}</Link>
                <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
                  {ORGANIZATION_TYPE_LABELS[org.organization_type]} <OrgVerificationBadge status={org.verification_status} />
                </p>
              </div>
            )}
            {!canManage && isPublished && (
              <Link
                href={`${ROUTES.newReport}?space=${space.id}`}
                className="inline-flex items-center gap-1.5 border-t pt-4 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                <Flag className="size-3.5" aria-hidden="true" /> Report a problem with this listing
              </Link>
            )}
          </div>
        </aside>
      </div>

      {/* Availability is a full-width band: the calendar needs the room. */}
      <section id="availability" aria-labelledby="schedule" className="scroll-mt-20 border-t bg-secondary/50 py-12 md:py-16">
        <div className="container-page space-y-6">
          <div className="max-w-2xl space-y-2">
            <h2 id="schedule" className="text-section">Available dates</h2>
            <p className="text-muted-foreground">Choose a day to see its time slots. Times are local to the space ({timezoneLabel}).</p>
          </div>
          <AvailabilityCalendar schedule={schedule} today={today} lastDate={lastDate} cutoffMinutes={nowMinutes} canRequest={canRequest} />
        </div>
      </section>

      {canRequest && (
        <div className="container-page grid gap-12 py-12 pb-28 md:py-16 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-16">
          <section id="request" aria-labelledby="request-heading" className="scroll-mt-20 space-y-6">
            <h2 id="request-heading" className="text-section">Request a booking</h2>
            {user ? (
              <BookingRequestForm
                spaceId={space.id}
                capacity={space.capacity}
                resources={space.resources}
                suitablePurposes={space.suitable_purposes}
                schedule={schedule}
                today={today}
                nowMinutes={nowMinutes}
                lastDate={lastDate}
                organizations={memberships.map((m) => ({ id: m.organization.id, name: m.organization.organization_name }))}
              />
            ) : (
              <div className="space-y-4">
                <p className="text-muted-foreground">Sign in or create a free account to request this space.</p>
                <div className="flex flex-wrap gap-3">
                  <Button asChild size="lg">
                    <Link href={signInHref}>Sign in to request</Link>
                  </Button>
                  <Button asChild size="lg" variant="outline">
                    <Link href={`${ROUTES.register}?next=${encodeURIComponent(`/spaces/${space.id}`)}`}>{ACTION_LABELS.createAccount}</Link>
                  </Button>
                </div>
              </div>
            )}
          </section>
          <section id="ask" aria-labelledby="ask-heading" className="scroll-mt-20 space-y-4 lg:border-l lg:pl-10">
            <h2 id="ask-heading" className="text-3xl">Ask a question</h2>
            <p className="text-sm text-muted-foreground">
              Not ready to book? Ask about access, equipment or timings. The reply arrives in your {PAGE_NAMES.enquiries}.
            </p>
            {user ? (
              <ActionForm action={sendEnquiry} submits={[{ label: "Send question", variant: "outline" }]} resetOnSuccess>
                <input type="hidden" name="spaceId" value={space.id} />
                <Label htmlFor="enquiry">Your question</Label>
                <Textarea id="enquiry" name="message" rows={4} minLength={10} maxLength={1000} required />
              </ActionForm>
            ) : (
              <Link href={signInHref} className="text-sm font-medium text-primary underline-offset-4 hover:underline">Sign in to ask a question</Link>
            )}
          </section>
        </div>
      )}

      {canRequest && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 backdrop-blur lg:hidden">
          <div className="container-page flex items-center gap-3 py-3">
            <Button asChild className="flex-1">
              <a href="#request">Request</a>
            </Button>
            <Button asChild variant="outline" className="flex-1">
              <a href="#ask">Ask a question</a>
            </Button>
          </div>
        </div>
      )}
    </BookingDateProvider>
  );
}

function Fact({ term, value, note }: { term: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="py-5 pr-4">
      <dt className="text-sm text-muted-foreground">{term}</dt>
      <dd className="mt-0.5 font-semibold">
        {value}
        {note && <span className="ml-2 rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success">{note}</span>}
      </dd>
    </div>
  );
}

function WomenFeaturesSection({ women }: { women: SpaceWomenFeatures }) {
  const amenities = [
    women.washroom_available && { icon: Droplets, label: "Separate / accessible washroom" },
    women.childcare_available && { icon: Baby, label: "Childcare support" },
    women.menstrual_hygiene_available && { icon: Check, label: "Menstrual hygiene products" },
  ].filter(Boolean) as { icon: typeof Check; label: string }[];
  const hasAny =
    women.women_friendly ||
    women.women_only ||
    women.women_led_provider ||
    amenities.length > 0 ||
    women.privacy_features.length > 0 ||
    women.security_features.length > 0;
  if (!hasAny) return null;

  return (
    <section aria-labelledby="women" className="rounded-lg border-l-2 border-women bg-women-soft/50 p-5 sm:p-7">
      <h2 id="women" className="mb-3 text-3xl">Safety, privacy and women-focused features</h2>
      <VerificationNote women={women} />
      {(amenities.length > 0 || women.privacy_features.length > 0 || women.security_features.length > 0) && (
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {amenities.length > 0 && (
          <FeatureList title="Amenities" items={amenities.map((a) => a.label)} />
        )}
        {women.privacy_features.length > 0 && (
          <FeatureList title="Privacy" items={women.privacy_features.map((p) => PRIVACY_FEATURE_LABELS[p])} />
        )}
        {women.security_features.length > 0 && (
          <FeatureList title="Security" items={women.security_features.map((s) => SECURITY_FEATURE_LABELS[s])} />
        )}
      </div>
      )}
    </section>
  );
}

/**
 * Says plainly who stands behind the women-focused details. Provider-declared
 * details are never presented as checked, and a check is not a safety guarantee.
 */
function VerificationNote({ women }: { women: SpaceWomenFeatures }) {
  const verified = isPlatformVerified(women);
  return (
    <p className="flex items-start gap-2 text-sm">
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
          verified ? "bg-primary text-primary-foreground" : "border border-women/40 bg-card text-women-foreground",
        )}
      >
        {verified && <BadgeCheck className="size-3.5" aria-hidden="true" />}
        {verified ? "Platform Verified" : "Declared by the provider"}
      </span>
      <span className="text-foreground/80">
        {verified
          ? `Our team reviewed the provider's checklist and evidence${women.verified_at ? ` on ${formatDate(women.verified_at.slice(0, 10))}` : ""}. This is not a guarantee of safety, so confirm anything important with the provider.`
          : "Not verified by the platform. Please confirm details with the provider."}
      </span>
    </p>
  );
}

function FeatureList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <ul className="space-y-1.5">
        {items.map((i) => (
          <li key={i} className="flex items-center gap-2 text-sm">
            <ShieldCheck className="size-4 text-women" aria-hidden="true" /> {i}
          </li>
        ))}
      </ul>
    </div>
  );
}
