import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, CheckCircle2, Circle, ImageIcon, Inbox, PartyPopper } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/common/stat-card";
import { ListingActions } from "@/features/spaces/components/listing-actions";
import { getManagedSpace } from "@/features/spaces/queries";
import { getAvailabilityForManager } from "@/features/availability/queries";
import { getIncomingBookings } from "@/features/bookings/queries";
import { requireUser } from "@/lib/auth";
import { formatInTimeZone } from "date-fns-tz";
import { isPastInTimeZone } from "@/lib/format";

export const metadata: Metadata = { title: "Manage space" };

export default async function ManageSpacePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/spaces/${id}`);
  const space = await getManagedSpace(id, user);
  if (!space) notFound();
  const sp = await searchParams;

  const today = formatInTimeZone(new Date(), space.timezone, "yyyy-MM-dd");
  const [availability, bookings] = await Promise.all([
    getAvailabilityForManager(space.id, today),
    getIncomingBookings(user.id, { spaceId: space.id }),
  ]);
  const openSlots = availability.slots.filter((s) => s.is_available).length;
  const pending = bookings.filter((b) => b.status === "pending" && !isPastInTimeZone(b.booking_date, b.start_time, space.timezone)).length;
  const upcoming = bookings.filter((b) => b.status === "accepted" && !isPastInTimeZone(b.booking_date, b.end_time, space.timezone)).length;

  const steps = [
    { done: true, label: "Add the space details", href: `/dashboard/spaces/${space.id}/edit` },
    { done: space.space_photos.length > 0, label: "Upload at least one photo", href: `/dashboard/spaces/${space.id}/photos` },
    { done: openSlots > 0, label: "Add upcoming availability", href: `/dashboard/spaces/${space.id}/availability` },
    { done: space.listing_status === "published", label: "Publish the listing", href: null },
  ];
  const archived = space.listing_status === "archived";

  return (
    <div className="space-y-6">
      {sp.created === "1" && (
        <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-accent/60 p-4 text-sm">
          <PartyPopper className="mt-0.5 size-5 text-primary" aria-hidden="true" />
          <div>
            <p className="font-medium">Listing saved!</p>
            <p className="text-muted-foreground">Next, add photos and the times the space is open so people can request it.</p>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Open slots ahead" value={openSlots} icon={CalendarClock} href={`/dashboard/spaces/${space.id}/availability`} />
        <StatCard label="Need your decision" value={pending} icon={Inbox} tone="warning" href={`/dashboard/bookings?status=pending&space=${space.id}`} />
        <StatCard label="Upcoming bookings" value={upcoming} icon={CheckCircle2} tone="success" href={`/dashboard/bookings?status=upcoming&space=${space.id}`} />
      </div>

      {!archived && (
        <Card>
          <CardHeader>
            <CardTitle className="font-sans text-base">Getting ready</CardTitle>
            <CardDescription>Listings with photos and availability get far more requests.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-2.5">
              {steps.map((s) => (
                <li key={s.label} className="flex items-center gap-3 text-sm">
                  {s.done ? (
                    <CheckCircle2 className="size-5 text-success" aria-label="Done" />
                  ) : (
                    <Circle className="size-5 text-muted-foreground" aria-label="To do" />
                  )}
                  {s.href && !s.done ? (
                    <Link href={s.href} className="text-primary hover:underline">{s.label}</Link>
                  ) : (
                    <span className={s.done ? "text-muted-foreground" : undefined}>{s.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="font-sans text-base">Listing status</CardTitle>
          <CardDescription>
            Published listings appear in search and accept requests. Unpublishing hides the space but keeps existing bookings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ListingActions spaceId={space.id} status={space.listing_status} canPublish />
        </CardContent>
      </Card>

      {space.space_photos.length === 0 && !archived && (
        <Button asChild variant="outline">
          <Link href={`/dashboard/spaces/${space.id}/photos`}>
            <ImageIcon /> Add photos
          </Link>
        </Button>
      )}
    </div>
  );
}
