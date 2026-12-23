import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import {
  ArrowLeft,
  Baby,
  BadgeCheck,
  Building2,
  CalendarClock,
  Check,
  Droplets,
  Lock,
  MapPin,
  Settings2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ListingStatusBadge, OrgVerificationBadge } from "@/components/common/status-badges";
import { PhotoGallery } from "@/features/spaces/components/photo-gallery";
import { WomenBadges } from "@/features/spaces/components/women-badges";
import { ScheduleOverview } from "@/features/availability/components/schedule-overview";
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
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";
import { groupPurposes } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";
import { addDaysToDate, formatDate, formatPrice, initials } from "@/lib/format";
import { profilePhotoUrl } from "@/lib/supabase/storage";
import type { SpaceWomenFeatures, WomenVerificationStatus } from "@/types/app";

const SCHEDULE_DAYS = 60;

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

  const [schedule, favoriteIds, memberships, managedIds, affordability] = await Promise.all([
    getPublicSchedule(space.id, today, addDaysToDate(today, SCHEDULE_DAYS)),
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

  return (
    <div className="container-page py-6 md:py-10">
      <Link href={ROUTES.explore} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> Back to {PAGE_NAMES.explore}
      </Link>

      {!isPublished && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-sm">
          <ListingStatusBadge status={space.listing_status} />
          <span>
            {canManage
              ? "Only you and your team can see this listing. Publish it to accept requests."
              : "This listing is no longer open for new requests. You can still see it because of your booking history."}
          </span>
        </div>
      )}

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{CATEGORY_LABELS[space.category]}</Badge>
            {women && (
              <WomenBadges
                womenFriendly={women.women_friendly}
                womenOnly={women.women_only}
                womenLed={women.women_led_provider}
                status={women.verification_status}
              />
            )}
          </div>
          <h1 className="text-3xl text-balance sm:text-4xl">{space.space_name}</h1>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden="true" /> {space.neighbourhood}, {space.city}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4" aria-hidden="true" /> Up to {space.capacity} people
            </span>
            {org && (
              <Link href={`/organizations/${org.id}`} className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline">
                <Building2 className="size-4" aria-hidden="true" /> {org.organization_name}
              </Link>
            )}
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

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="about">
            <h2 id="about" className="mb-3 text-2xl">About this space</h2>
            <p className="whitespace-pre-line leading-relaxed text-foreground/90">{space.description}</p>
          </section>

          {space.suitable_purposes.length > 0 && (
            <section aria-labelledby="purposes">
              <h2 id="purposes" className="mb-3 text-2xl">Suitable for</h2>
              <div className="space-y-4">
                {groupPurposes(space.suitable_purposes).map(({ group, purposes }) => (
                  <div key={group.id}>
                    <h3 className={cn("eyebrow mb-2", group.tone === "women" ? "text-women-foreground" : "text-muted-foreground")}>{group.title}</h3>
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
                  </div>
                ))}
              </div>
            </section>
          )}

          {space.facilities.length > 0 && (
            <section aria-labelledby="facilities">
              <h2 id="facilities" className="mb-3 text-2xl">Facilities</h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                {space.facilities.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm">
                    <Check className="size-4 text-success" aria-hidden="true" /> {FACILITY_LABELS[f]}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {space.resources.length > 0 && (
            <section aria-labelledby="resources">
              <h2 id="resources" className="mb-3 text-2xl">Resources you can request</h2>
              <div className="flex flex-wrap gap-2">
                {space.resources.map((r) => (
                  <Badge key={r} variant="secondary" className="h-7 px-3">{r}</Badge>
                ))}
              </div>
            </section>
          )}

          {women && <WomenFeaturesSection women={women} />}

          {space.usage_rules && (
            <section aria-labelledby="rules">
              <h2 id="rules" className="mb-3 text-2xl">House rules</h2>
              <p className="whitespace-pre-line rounded-lg border bg-card p-4 text-sm leading-relaxed">{space.usage_rules}</p>
            </section>
          )}

          <section aria-labelledby="schedule">
            <h2 id="schedule" className="mb-1 text-2xl">Upcoming availability</h2>
            <p className="mb-3 text-sm text-muted-foreground">
              Times are local to the space: {timezoneLabel}. Booked slots are shown without any personal details.
            </p>
            <ScheduleOverview entries={schedule} timezoneLabel={timezoneLabel} limit={12} />
          </section>

          <section aria-labelledby="location">
            <h2 id="location" className="mb-3 text-2xl">Location</h2>
            <p className="text-sm">
              {space.neighbourhood}, {space.city}, {space.state}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Lock className="size-3.5" aria-hidden="true" />
              The full address is shared by the provider once your booking is accepted.
            </p>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            {host && (
              <Card size="sm">
                <CardHeader>
                  <CardDescription>Hosted by</CardDescription>
                  <div className="flex items-center gap-3 pt-1">
                    <Avatar className="size-11">
                      <AvatarImage src={profilePhotoUrl(host.profile_photo) ?? undefined} alt="" />
                      <AvatarFallback>{initials(host.full_name)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <CardTitle className="font-sans text-base">{host.full_name || "Space provider"}</CardTitle>
                      <p className="text-xs text-muted-foreground">Member since {formatDate(host.member_since.slice(0, 10), "MMM yyyy")}</p>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            )}
            {org && (
              <Card size="sm">
                <CardHeader>
                  <CardDescription>Listed by organisation</CardDescription>
                  <CardTitle className="font-sans text-base">
                    <Link href={`/organizations/${org.id}`} className="hover:underline">{org.organization_name}</Link>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>{ORGANIZATION_TYPE_LABELS[org.organization_type]}</span>
                  <OrgVerificationBadge status={org.verification_status} />
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-baseline gap-2">
                <CardTitle className="text-2xl">
                  {formatPrice(space.pricing_type, space.price_amount, space.pricing_unit, space.currency)}
                </CardTitle>
                {space.pricing_type === "discounted" && <Badge className="bg-secondary text-secondary-foreground">Community rate</Badge>}
                {isLowCost && <Badge className="bg-success-soft text-success">Low cost</Badge>}
              </div>
              <CardDescription className="flex items-center gap-1.5">
                <CalendarClock className="size-4" aria-hidden="true" /> Request a time — the provider confirms.
              </CardDescription>
            </CardHeader>
            <Separator />
            <CardContent className="pt-5">
              {canManage ? (
                <div className="space-y-3 text-sm">
                  <p className="text-muted-foreground">You manage this listing, so you can&apos;t book it yourself.</p>
                  <Button asChild className="w-full">
                    <Link href={`/dashboard/spaces/${space.id}/availability`}>Manage availability</Link>
                  </Button>
                </div>
              ) : !isPublished ? (
                <p className="text-sm text-muted-foreground">This space is not accepting new requests right now.</p>
              ) : !user ? (
                <div className="space-y-3 text-sm">
                  <p className="text-muted-foreground">Sign in or create a free account to request this space.</p>
                  <Button asChild className="w-full" size="lg">
                    <Link href={`/login?next=${encodeURIComponent(`/spaces/${space.id}`)}`}>Sign in to request</Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full">
                    <Link href={`/register?next=${encodeURIComponent(`/spaces/${space.id}`)}`}>Create an account</Link>
                  </Button>
                </div>
              ) : (
                <BookingRequestForm
                  spaceId={space.id}
                  capacity={space.capacity}
                  resources={space.resources}
                  suitablePurposes={space.suitable_purposes}
                  schedule={schedule}
                  today={today}
                  nowMinutes={nowMinutes}
                  organizations={memberships.map((m) => ({ id: m.organization.id, name: m.organization.organization_name }))}
                />
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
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
    <section aria-labelledby="women" className="rounded-lg border-l-2 border-women bg-women-soft/50 p-5">
      <h2 id="women" className="mb-2 text-2xl">Safety, privacy and women-focused features</h2>
      <VerificationNote status={women.verification_status} />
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
 * details are never presented as checked, and a check is not a safety certificate.
 */
function VerificationNote({ status }: { status: WomenVerificationStatus }) {
  const verified = status === "verified";
  const text = verified
    ? "Our team has reviewed these details with the provider. This is not a safety certification, so confirm anything important with the provider."
    : status === "pending"
      ? "Declared by the provider. Our team's review is in progress. Please confirm details with the provider."
      : "Declared by the provider and not verified by the platform. Please confirm details with the provider.";
  return (
    <p className="flex items-start gap-2 text-sm">
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
          verified ? "bg-women text-white" : "border border-women/40 bg-card text-women-foreground",
        )}
      >
        {verified && <BadgeCheck className="size-3.5" aria-hidden="true" />}
        {verified ? "Verified" : "Self-reported"}
      </span>
      <span className="text-foreground/80">{text}</span>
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
