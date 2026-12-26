import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, CheckCircle2, Circle, ImageIcon, Inbox, PartyPopper } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/common/stat-card";
import { ListingActions } from "@/features/spaces/components/listing-actions";
import { getListingReview, getManagedSpace } from "@/features/spaces/queries";
import { getAvailabilityForManager } from "@/features/availability/queries";
import { getIncomingBookings } from "@/features/bookings/queries";
import { requireUser } from "@/lib/auth";
import { formatInTimeZone } from "date-fns-tz";
import { formatDateTime, isPastInTimeZone } from "@/lib/format";
import { REVIEW_ACTION_LABELS } from "@/lib/constants";
import type { ListingStatus } from "@/types/app";

export const metadata: Metadata = { title: "Manage space" };

const STATUS_HELP: Record<ListingStatus, string> = {
  draft: "Only you and your team can see a draft. Submit it when it is ready; the platform team reviews every listing before it is public.",
  pending_approval: "The platform team is reviewing this listing. You will get a notification with the decision.",
  changes_requested: "Make the changes below, then submit the listing again.",
  rejected: "This listing was not approved. You can change it and submit it again.",
  published: "Approved listings appear in search and accept requests. Unpublishing hides the space but keeps existing bookings.",
  unpublished: "Hidden from search. Existing bookings are kept.",
  archived: "Kept for booking history only.",
};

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
  const [availability, bookings, review] = await Promise.all([
    getAvailabilityForManager(space.id, today),
    getIncomingBookings(user.id, { spaceId: space.id }),
    getListingReview(space.id),
  ]);
  const openSlots = availability.slots.filter((s) => s.is_available).length;
  const pending = bookings.filter((b) => b.status === "pending" && !isPastInTimeZone(b.booking_date, b.start_time, space.timezone)).length;
  const upcoming = bookings.filter((b) => b.status === "accepted" && !isPastInTimeZone(b.booking_date, b.end_time, space.timezone)).length;

  const steps = [
    { done: true, label: "Add the space details", href: `/dashboard/spaces/${space.id}/edit` },
    { done: space.space_photos.length > 0, label: "Upload at least one photo", href: `/dashboard/spaces/${space.id}/photos` },
    { done: openSlots > 0, label: "Add upcoming availability", href: `/dashboard/spaces/${space.id}/availability` },
    {
      done: ["pending_approval", "published"].includes(space.listing_status) || (review.approvedAt !== null && !review.editedSinceReview),
      label: "Submit the listing for approval (below)",
      href: null,
    },
  ];
  const archived = space.listing_status === "archived";
  const lastDecision = review.reviews.find((r) => r.action !== "submitted");

  return (
    <div className="space-y-6">
      {sp.created === "1" && (
        <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-accent/60 p-4 text-sm">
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
          <CardDescription>{STATUS_HELP[space.listing_status]}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {lastDecision?.comments && ["changes_requested", "rejected"].includes(space.listing_status) && (
            <div className="rounded-lg border-l-2 border-warning bg-warning-soft/60 p-4 text-sm">
              <p className="font-semibold">Message from the platform team</p>
              <p className="mt-1 break-words whitespace-pre-line">{lastDecision.comments}</p>
            </div>
          )}
          {space.listing_status === "published" && review.editedSinceReview && (
            <p className="text-sm text-muted-foreground">
              You changed this listing after it was approved. It stays public while the platform team looks at the changes.
            </p>
          )}
          <ListingActions
            spaceId={space.id}
            status={space.listing_status}
            needsReview={review.approvedAt === null || review.editedSinceReview}
          />
          {review.reviews.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-medium">Review history</summary>
              <ol className="mt-3 space-y-2 border-l pl-4">
                {review.reviews.map((r) => (
                  <li key={r.id}>
                    <span className="font-medium">{REVIEW_ACTION_LABELS[r.action] ?? r.action}</span>{" "}
                    <time dateTime={r.created_at} className="text-muted-foreground">{formatDateTime(r.created_at)}</time>
                    {r.comments && <p className="break-words whitespace-pre-line">{r.comments}</p>}
                  </li>
                ))}
              </ol>
            </details>
          )}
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
