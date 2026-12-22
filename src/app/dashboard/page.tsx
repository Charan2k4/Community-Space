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
  Warehouse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { BookingList, BookingListItem } from "@/features/bookings/components/booking-list-item";
import { getIncomingBookings, getMyRequests } from "@/features/bookings/queries";
import { getFavoriteIds } from "@/features/favorites/queries";
import { getMyOrganizations } from "@/features/organizations/queries";
import { getManagedSpaces } from "@/features/spaces/queries";
import { hasRole, requireUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants";
import { isPastInTimeZone, todayInTimeZone } from "@/lib/format";

export const metadata: Metadata = { title: "Overview" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser("/dashboard");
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
  const upcomingHosted = incoming.filter((b) => b.status === "accepted" && b.booking_date >= today && !isPastInTimeZone(b.booking_date, b.end_time, tz(b)));
  const published = spaces.filter((s) => s.listing_status === "published").length;
  const firstName = user.fullName.split(" ")[0] || "there";

  return (
    <div className="space-y-10">
      <PageHeader
        title={`Hi, ${firstName}`}
        description={`Signed in as ${user.roles.filter((r) => r !== "seeker").map((r) => ROLE_LABELS[r]).join(", ") || ROLE_LABELS.seeker}.`}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/explore">
                <Search /> Find a space
              </Link>
            </Button>
            {isProvider && (
              <Button asChild>
                <Link href="/dashboard/spaces/new">
                  <Plus /> List a space
                </Link>
              </Button>
            )}
          </>
        }
      />

      {sp.welcome === "1" && (
        <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-accent/60 p-4">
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
        <h2 id="my-bookings" className="text-xl font-semibold">Your bookings</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Awaiting response" value={pendingMine.length} icon={Clock3} tone="warning" href="/dashboard/requests?status=pending" />
          <StatCard label="Upcoming confirmed" value={upcomingMine.length} icon={CalendarCheck} tone="success" href="/dashboard/requests?status=accepted" />
          <StatCard label="Saved spaces" value={favoriteIds.size} icon={Heart} tone="women" href="/dashboard/favorites" />
        </div>
        {upcomingMine.length > 0 ? (
          <BookingList>
            {upcomingMine.slice(0, 3).map((b) => (
              <BookingListItem
                key={b.id}
                item={{
                  id: b.id,
                  href: `/dashboard/requests/${b.id}`,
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
                <Link href="/explore">Explore spaces</Link>
              </Button>
            }
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            No upcoming confirmed bookings.{" "}
            <Link href="/dashboard/requests" className="text-primary hover:underline">See all your requests</Link>
          </p>
        )}
      </section>

      {/* Provider */}
      {isProvider ? (
        <section aria-labelledby="hosting" className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <h2 id="hosting" className="text-xl font-semibold">Hosting</h2>
            <Link href="/dashboard/bookings" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
              All requests <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Spaces listed" value={spaces.length} hint={`${published} published`} icon={Warehouse} href="/dashboard/spaces" />
            <StatCard label="Need your decision" value={pendingIncoming.length} icon={Inbox} tone="warning" href="/dashboard/bookings?status=pending" />
            <StatCard label="Upcoming hosted" value={upcomingHosted.length} icon={CalendarCheck} tone="success" href="/dashboard/bookings?status=accepted" />
          </div>
          {spaces.length === 0 ? (
            <EmptyState
              icon={Warehouse}
              title="List your first space"
              description="Add photos, set your price (free is welcome!) and choose when the space is open."
              action={
                <Button asChild>
                  <Link href="/dashboard/spaces/new">
                    <Plus /> List a space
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
                    href: `/dashboard/bookings/${b.id}`,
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
          {isOrgRep && memberships.length === 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-sans text-base">
                  <Building2 className="size-4.5" /> Set up your organisation
                </CardTitle>
                <CardDescription>Create a profile for your NGO, school or society so spaces can be listed under its name and your team can help manage them.</CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild size="sm">
                  <Link href="/dashboard/organizations/new">Create organisation</Link>
                </Button>
              </CardContent>
            </Card>
          )}
        </section>
      ) : (
        <Card className="bg-gradient-to-br from-marigold-soft/70 to-card">
          <CardHeader>
            <CardTitle className="font-sans text-base">Have a space you could share?</CardTitle>
            <CardDescription>
              Turn on space provider features to list a hall, classroom or room, or register as an organisation
              representative. You keep your seeker access.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/profile#roles">Become a provider</Link>
            </Button>
          </CardContent>
        </Card>
      )}

    </div>
  );
}
