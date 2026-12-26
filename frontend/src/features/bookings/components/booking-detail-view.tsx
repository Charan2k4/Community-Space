import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  Mail,
  MapPin,
  MessageSquareText,
  Phone,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { BookingStatusBadge } from "@/components/common/status-badges";
import { FormAlert } from "@/components/common/form-alert";
import { SpacePhoto } from "@/features/spaces/components/space-photo";
import { PURPOSE_LABELS } from "@/lib/constants";
import { formatDate, formatDateTime, formatTimeRange, isPastInTimeZone, pluralize } from "@/lib/format";
import type { getBookingDetail } from "../queries";
import { CancelBookingDialog } from "./cancel-booking-dialog";
import { DecisionPanel } from "./decision-panel";
import { OutcomeForm } from "./outcome-form";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

type Detail = NonNullable<Awaited<ReturnType<typeof getBookingDetail>>>;

export function BookingDetailView({ detail, mode, justSent }: { detail: Detail; mode: "requester" | "manager"; justSent?: boolean }) {
  const { booking: b, conflicts, cover, location } = detail;
  const space = b.spaces;
  const timezone = space?.timezone ?? "Asia/Kolkata";
  const started = isPastInTimeZone(b.booking_date, b.start_time, timezone);
  const ended = isPastInTimeZone(b.booking_date, b.end_time, timezone);
  const expired = b.status === "pending" && started;
  const acceptedConflict = conflicts.some((c) => c.status === "accepted");
  const pendingConflicts = conflicts.filter((c) => c.status === "pending");
  const owner = space?.owner ?? null;
  const contact = mode === "requester" ? owner : b.requester;

  return (
    <div className="space-y-6">
      <Link
        href={mode === "requester" ? ROUTES.myRequests : ROUTES.bookingRequests}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> {mode === "requester" ? PAGE_NAMES.myRequests : PAGE_NAMES.bookingRequests}
      </Link>

      {justSent && b.status === "pending" && (
        <FormAlert tone="success" message="Your request has been sent. You'll see the provider's decision here." />
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <SpacePhoto path={cover} alt="" sizes="160px" className="aspect-[4/3] w-full shrink-0 rounded-xl sm:w-40" />
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <BookingStatusBadge status={b.status} expired={expired} />
            {b.status === "accepted" && ended && <Badge variant="secondary">Completed</Badge>}
          </div>
          <h1 className="text-2xl sm:text-3xl">
            {space ? (
              <Link href={`/spaces/${space.id}`} className="hover:underline">{space.space_name}</Link>
            ) : (
              "Space no longer available"
            )}
          </h1>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden="true" /> {formatDate(b.booking_date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden="true" /> {formatTimeRange(b.start_time, b.end_time)}
            </span>
            {space && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" aria-hidden="true" /> {space.neighbourhood}, {space.city}
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {mode === "manager" && b.status === "pending" && !expired && (acceptedConflict || pendingConflicts.length > 0) && (
            <div role="alert" className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning-soft p-4 text-sm">
              <AlertTriangle className="mt-0.5 size-4.5 shrink-0 text-warning-foreground" aria-hidden="true" />
              <div className="space-y-1">
                {acceptedConflict ? (
                  <p className="font-medium">This time overlaps a booking you have already accepted, so it can&apos;t be accepted.</p>
                ) : (
                  <p className="font-medium">
                    {pendingConflicts.length === 1 ? "Another pending request overlaps" : `${pendingConflicts.length} other pending requests overlap`} this time.
                  </p>
                )}
                <p className="text-muted-foreground">
                  Only one booking can be accepted for any time slot. Overlapping requests:{" "}
                  {conflicts.map((c, i) => (
                    <span key={c.id}>
                      {i > 0 && ", "}
                      <Link href={`/dashboard/bookings/${c.id}`} className="underline">
                        {formatTimeRange(c.start_time, c.end_time)} ({c.status})
                      </Link>
                    </span>
                  ))}
                </p>
              </div>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="font-sans text-base">Request details</CardTitle>
              <CardDescription>Sent {formatDateTime(b.created_at, timezone)}</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <DetailItem label="Purpose">{PURPOSE_LABELS[b.purpose]}</DetailItem>
                <DetailItem label="Expected attendees">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="size-4 text-muted-foreground" /> {b.expected_attendees}
                    {space && <span className="text-muted-foreground">of {space.capacity} max</span>}
                  </span>
                </DetailItem>
                <DetailItem label="Activity" className="sm:col-span-2">
                  <p className="whitespace-pre-line">{b.activity_description}</p>
                </DetailItem>
                {b.resources_required.length > 0 && (
                  <DetailItem label="Resources requested" className="sm:col-span-2">
                    <div className="flex flex-wrap gap-1.5">
                      {b.resources_required.map((r) => (
                        <Badge key={r} variant="secondary">{r}</Badge>
                      ))}
                    </div>
                  </DetailItem>
                )}
                {b.organizations && (
                  <DetailItem label="On behalf of">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="size-4 text-muted-foreground" /> {b.organizations.organization_name}
                    </span>
                  </DetailItem>
                )}
                {b.additional_note && (
                  <DetailItem label="Note from requester" className="sm:col-span-2">
                    <p className="whitespace-pre-line">{b.additional_note}</p>
                  </DetailItem>
                )}
              </dl>
            </CardContent>
          </Card>

          {(b.owner_response || b.decision_at) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-sans text-base">
                  <MessageSquareText className="size-4.5" /> Provider&apos;s response
                </CardTitle>
                {b.decision_at && <CardDescription>Decided {formatDateTime(b.decision_at, timezone)}</CardDescription>}
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm">{b.owner_response || "No message was added."}</p>
              </CardContent>
            </Card>
          )}

          {b.status === "cancelled" && (
            <Card>
              <CardHeader>
                <CardTitle className="font-sans text-base">Cancelled</CardTitle>
                {b.cancelled_at && (
                  <CardDescription>
                    {formatDateTime(b.cancelled_at, timezone)}
                    {b.cancelled_by && (b.cancelled_by === b.requester_id ? " by the requester" : " by the provider")}
                  </CardDescription>
                )}
              </CardHeader>
              {b.cancellation_reason && (
                <CardContent>
                  <p className="whitespace-pre-line text-sm">{b.cancellation_reason}</p>
                </CardContent>
              )}
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          {mode === "manager" && b.status === "pending" && !expired && (
            <Card>
              <CardHeader>
                <CardTitle className="font-sans text-base">Your decision</CardTitle>
                <CardDescription>Accepting reserves this time slot. Other overlapping requests can then only be rejected.</CardDescription>
              </CardHeader>
              <CardContent>
                <DecisionPanel bookingId={b.id} hasConflict={acceptedConflict} />
              </CardContent>
            </Card>
          )}

          {expired && (
            <Card>
              <CardContent className="text-sm text-muted-foreground">
                This request expired because its start time passed before a decision was made.
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="font-sans text-base">{mode === "requester" ? "Space provider" : "Requester"}</CardTitle>
              {!contact && (
                <CardDescription>
                  {mode === "requester"
                    ? "Contact details are shared once the provider accepts your request."
                    : "This account is no longer available."}
                </CardDescription>
              )}
            </CardHeader>
            {contact && (
              <CardContent className="space-y-2 text-sm">
                <p className="font-medium">{contact.full_name}</p>
                <a href={`mailto:${contact.email}`} className="flex items-center gap-2 hover:underline">
                  <Mail className="size-4 text-muted-foreground" /> {contact.email}
                </a>
                {contact.phone && (
                  <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 hover:underline">
                    <Phone className="size-4 text-muted-foreground" /> {contact.phone}
                  </a>
                )}
              </CardContent>
            )}
            {space && location && (
              <>
                <Separator />
                <CardContent className="space-y-1 text-sm">
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Address</p>
                  <p>{location.address}</p>
                  <p className="text-muted-foreground">
                    {space.neighbourhood}, {space.city} {location.postal_code}
                  </p>
                </CardContent>
              </>
            )}
          </Card>

          {b.status === "accepted" && ended && (
            <Card>
              <CardHeader>
                <CardTitle className="font-sans text-base">Attendance</CardTitle>
                <CardDescription>
                  {b.took_place === null
                    ? "How did it go? Recorded attendance is added to the community impact figures on the homepage, as a total only."
                    : b.took_place
                      ? `${pluralize(b.actual_attendees ?? 0, "person", "people")} attended. ${b.community_programme ? "Counted as a community programme." : "Not counted as a community programme."}`
                      : "Recorded as not having taken place."}
                </CardDescription>
              </CardHeader>
              {(b.took_place === null || mode === "manager") && (
                <CardContent>
                  <OutcomeForm
                    bookingId={b.id}
                    capacity={space?.capacity ?? null}
                    recorded={b.took_place === null ? null : { tookPlace: b.took_place, attendees: b.actual_attendees, community: Boolean(b.community_programme) }}
                  />
                </CardContent>
              )}
            </Card>
          )}

          {b.status === "accepted" && !started && (
            <Card>
              <CardContent className="space-y-3">
                <p className="flex items-start gap-2 text-sm">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                  {mode === "requester" ? "Your booking is confirmed." : "This time slot is reserved for this booking."}
                </p>
                <CancelBookingDialog
                  bookingId={b.id}
                  requireReason={mode === "manager"}
                  description={
                    mode === "requester"
                      ? "The provider will see that you cancelled and the time slot will be released for others."
                      : "The requester will see your reason. Please only cancel when truly necessary."
                  }
                />
              </CardContent>
            </Card>
          )}

          {mode === "requester" && b.status === "pending" && !expired && (
            <CancelBookingDialog
              bookingId={b.id}
              requireReason={false}
              triggerLabel="Withdraw request"
              description="Your request will be withdrawn. You can send a new one any time."
            />
          )}

          <Button asChild variant="ghost" size="sm" className="w-full text-muted-foreground">
            <Link href={`${ROUTES.newReport}?booking=${b.id}`}>
              <Flag /> Report a problem
            </Link>
          </Button>

          {mode === "manager" && space && (
            <Button asChild variant="ghost" className="w-full">
              <Link href={`/dashboard/spaces/${space.id}/availability`}>
                <ExternalLink /> View space schedule
              </Link>
            </Button>
          )}
        </aside>
      </div>
    </div>
  );
}

function DetailItem({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}
