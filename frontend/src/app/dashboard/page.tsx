import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CalendarClock,
  Clock3,
  Heart,
  Inbox,
  PartyPopper,
  Plus,
  Search,
  Settings2,
  Warehouse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { RoleBadges } from "@/components/common/role-badges";
import { StatCard } from "@/components/common/stat-card";
import { BookingList, BookingListItem } from "@/features/bookings/components/booking-list-item";
import { getIncomingBookings, getMyRequests } from "@/features/bookings/queries";
import { getFavoriteIds } from "@/features/favorites/queries";
import { MANAGER_ROLES, getMyOrganizations } from "@/features/organizations/queries";
import { getManagedSpaces } from "@/features/spaces/queries";
import { hasRole, requireUser } from "@/lib/auth";
import { MEMBERSHIP_ROLE_LABELS } from "@/lib/constants";
import { isPastInTimeZone, todayInTimeZone } from "@/lib/format";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";
import { PURPOSE_LABELS } from "@/lib/taxonomy";

export const metadata: Metadata = { title: PAGE_NAMES.overview };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser(ROUTES.dashboard);
  const sp = await searchParams;
  const isOwner = hasRole(user, "owner");
  const isOrgRep = hasRole(user, "organization_representative");
  const isProvider = isOwner || isOrgRep;
  const today = todayInTimeZone();

  const [requests, favoriteIds, memberships, spaces, incoming] = await Promise.all([
    getMyRequests(user.id),
    getFavoriteIds(user.id),
    getMyOrganizations(user.id),
    isProvider ? getManagedSpaces(user.id) : Promise.resolve([]),
    isProvider ? getIncomingBookings(user.id) : Promise.resolve([]),
  ]);

  const tz = (b: { spaces: { timezone: string } | null }) => b.spaces?.timezone ?? "Asia/Kolkata";
  const upcomingMine = requests
    .filter((b) => b.status === "accepted" && !isPastInTimeZone(b.booking_date, b.end_time, tz(b)))
    .sort((a, b) => (a.booking_date + a.start_time).localeCompare(b.booking_date + b.start_time));
  const pendingMine = requests.filter((b) => b.status === "pending" && !isPastInTimeZone(b.booking_date, b.start_time, tz(b)));

  const pendingIncoming = incoming.filter((b) => b.status === "pending" && !isPastInTimeZone(b.booking_date, b.start_time, tz(b)));
  const upcomingHosted = incoming
    .filter((b) => b.status === "accepted" && b.booking_date >= today && !isPastInTimeZone(b.booking_date, b.end_time, tz(b)))
    .sort((a, b) => (a.booking_date + a.start_time).localeCompare(b.booking_date + b.start_time));
  const published = spaces.filter((s) => s.listing_status === "published").length;
  const firstName = user.fullName.split(" ")[0] || "there";
  // Organisations this account represents (it can manage their spaces).
  const represented = memberships.filter((m) => MANAGER_ROLES.includes(m.role));

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Hi, ${firstName}`}
        description="Your bookings, saved spaces and anything you host, in one place."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={ROUTES.explore}>
                <Search /> {PAGE_NAMES.explore}
              </Link>
            </Button>
            <Button asChild>
              <Link href={ROUTES.newSpace}>
                <Plus /> {PAGE_NAMES.listSpace}
              </Link>
            </Button>
          </>
        }
      />

      {/* The account's real roles, read from the database on every request. */}
      <section
        aria-labelledby="account-heading"
        className="flex flex-col gap-4 border-y py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-2">
          <h2 id="account-heading" className="font-sans text-sm font-medium text-muted-foreground">
            Signed in as {user.email}
          </h2>
          <RoleBadges roles={user.roles} />
          {represented.length > 0 && (
            <p className="text-sm">
              <span className="text-muted-foreground">Representing </span>
              {represented.map((m, i) => (
                <span key={m.organization.id}>
                  {i > 0 && ", "}
                  <Link href={`${ROUTES.organisations}/${m.organization.id}`} className="font-medium text-primary hover:underline">
                    {m.organization.organization_name}
                  </Link>
                  <span className="text-muted-foreground"> ({MEMBERSHIP_ROLE_LABELS[m.role]})</span>
                </span>
              ))}
            </p>
          )}
        </div>
        <Button asChild variant="ghost" size="sm" className="self-start sm:self-center">
          <Link href={ROUTES.roles}>
            <Settings2 /> Manage roles
          </Link>
        </Button>
      </section>

      {sp.welcome === "1" && (
        <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-secondary p-4">
          <PartyPopper className="mt-0.5 size-5 text-primary" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-medium">Welcome to Community Space Bank!</p>
            <p className="text-muted-foreground">
              {isOrgRep
                ? "Start by creating your organisation's profile, then list its spaces."
                : isOwner
                  ? "List your first space and add the times it's open."
                  : "Browse spaces near you and send your first booking request."}
            </p>
          </div>
        </div>
      )}

      {/* Seeker */}
      <section aria-labelledby="my-bookings" className="space-y-4">
        <h2 id="my-bookings" className="text-subsection">Your bookings</h2>
        <div className="grid sm:grid-cols-3 sm:gap-6">
          <StatCard label="Awaiting response" value={pendingMine.length} icon={Clock3} tone="warning" href={`${ROUTES.myRequests}?status=pending`} />
          <StatCard label="Upcoming confirmed" value={upcomingMine.length} icon={CalendarCheck} tone="success" href={`${ROUTES.myRequests}?status=accepted`} />
          <StatCard label="Saved spaces" value={favoriteIds.size} icon={Heart} href={ROUTES.favourites} />
        </div>
        {upcomingMine.length > 0 && <h3 className="pt-1 text-base font-semibold">Upcoming accepted bookings</h3>}
        {upcomingMine.length > 0 ? (
          <BookingList>
            {upcomingMine.slice(0, 3).map((b) => (
              <BookingListItem
                key={b.id}
                item={{
                  id: b.id,
                  href: `${ROUTES.myRequests}/${b.id}`,
                  spaceName: b.spaces?.space_name ?? "Space",
                  cover: b.cover,
                  bookingDate: b.booking_date,
                  startTime: b.start_time,
                  endTime: b.end_time,
                  timezone: tz(b),
                  status: b.status,
                  attendees: b.expected_attendees,
                  subtitle: b.spaces ? <span className="text-muted-foreground">{b.spaces.neighbourhood}, {b.spaces.city}</span> : null,
                }}
              />
            ))}
          </BookingList>
        ) : requests.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No bookings yet"
            description="Find a hall, classroom or meeting room for your next workshop, class or meeting."
            action={
              <Button asChild>
                <Link href={ROUTES.explore}>{PAGE_NAMES.explore}</Link>
              </Button>
            }
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            No upcoming confirmed bookings.{" "}
            <Link href={ROUTES.myRequests} className="text-primary hover:underline">See all your requests</Link>
          </p>
        )}
      </section>

      {/* Provider */}
      {isProvider ? (
        <section aria-labelledby="hosting" className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <h2 id="hosting" className="text-subsection">Hosting</h2>
            <Link href={ROUTES.bookingRequests} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
              {PAGE_NAMES.bookingRequests} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid sm:grid-cols-3 sm:gap-6">
            <StatCard label="Spaces listed" value={spaces.length} hint={`${published} approved and public`} icon={Warehouse} href={ROUTES.mySpaces} />
            <StatCard label="Need your decision" value={pendingIncoming.length} icon={Inbox} tone="warning" href={`${ROUTES.bookingRequests}?status=pending`} />
            <StatCard label="Upcoming hosted" value={upcomingHosted.length} icon={CalendarCheck} tone="success" href={`${ROUTES.bookingRequests}?status=accepted`} />
          </div>
          {spaces.length === 0 ? (
            <EmptyState
              icon={Warehouse}
              title="List your first space"
              description="Add photos, set your price (free is welcome!) and choose when the space is open."
              action={
                <Button asChild>
                  <Link href={ROUTES.newSpace}>
                    <Plus /> {PAGE_NAMES.listSpace}
                  </Link>
                </Button>
              }
            />
          ) : pendingIncoming.length > 0 ? (
            <BookingList>
              {pendingIncoming.slice(0, 5).map((b) => (
                <BookingListItem
                  key={b.id}
                  item={{
                    id: b.id,
                    href: `${ROUTES.bookingRequests}/${b.id}`,
                    spaceName: b.spaces?.space_name ?? "Space",
                    cover: b.cover,
                    bookingDate: b.booking_date,
                    startTime: b.start_time,
                    endTime: b.end_time,
                    timezone: tz(b),
                    status: b.status,
                    attendees: b.expected_attendees,
                    subtitle: (
                      <span className="text-muted-foreground">
                        From {b.requester?.full_name || "a community member"}
                        {b.organizations ? ` · ${b.organizations.organization_name}` : ""}
                      </span>
                    ),
                  }}
                />
              ))}
            </BookingList>
          ) : (
            <p className="text-sm text-muted-foreground">You&apos;re all caught up. No requests are waiting for a decision.</p>
          )}
          {upcomingHosted.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="text-base font-semibold">Upcoming accepted bookings</h3>
              <BookingList>
                {upcomingHosted.slice(0, 5).map((b) => (
                  <BookingListItem
                    key={b.id}
                    item={{
                      id: b.id,
                      href: `${ROUTES.bookingRequests}/${b.id}`,
                      spaceName: b.spaces?.space_name ?? "Space",
                      cover: b.cover,
                      bookingDate: b.booking_date,
                      startTime: b.start_time,
                      endTime: b.end_time,
                      timezone: tz(b),
                      status: b.status,
                      attendees: b.expected_attendees,
                      subtitle: (
                        <span className="text-muted-foreground">
                          {PURPOSE_LABELS[b.purpose]} · {b.requester?.full_name || "A community member"}
                          {b.organizations ? ` for ${b.organizations.organization_name}` : ""}
                          {b.spaces ? ` · ${b.spaces.neighbourhood}, ${b.spaces.city}` : ""}
                        </span>
                      ),
                    }}
                  />
                ))}
              </BookingList>
            </div>
          )}
          {isOrgRep && represented.length === 0 && (
            <ActionRow
              icon={Building2}
              title="Set up your organisation"
              text="Create a profile for your NGO, school or society so spaces can be listed under its name and your team can help manage them."
              href={ROUTES.newOrganisation}
              label={PAGE_NAMES.registerOrganisation}
            />
          )}
        </section>
      ) : (
        <section aria-labelledby="share-heading" className="space-y-4">
          <div className="space-y-1">
            <h2 id="share-heading" className="text-subsection">Have a space you could share?</h2>
            <p className="text-sm text-muted-foreground">
              Use this same account. The right role is added in one step, and you keep everything you can do now.
            </p>
          </div>
          <div className="grid gap-x-8 md:grid-cols-2">
            <ActionRow
              icon={Warehouse}
              title={PAGE_NAMES.listSpace}
              text="A hall, classroom or room you own or manage."
              href={ROUTES.newSpace}
              label="Start listing"
            />
            <ActionRow
              icon={Building2}
              title={PAGE_NAMES.registerOrganisation}
              text="An NGO, school, college or society that shares its spaces."
              href={ROUTES.newOrganisation}
              label="Register"
            />
          </div>
        </section>
      )}
    </div>
  );
}

function ActionRow({
  icon: Icon,
  title,
  text,
  href,
  label,
}: {
  icon: typeof Warehouse;
  title: string;
  text: string;
  href: string;
  label: string;
}) {
  return (
    <div className="flex items-center gap-4 border-t py-4">
      <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      <Button asChild variant="outline" size="sm">
        <Link href={href}>
          {label} <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}
