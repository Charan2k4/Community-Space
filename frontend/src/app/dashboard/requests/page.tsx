import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageHeader } from "@/components/common/page-header";
import { BookingList, BookingListItem } from "@/features/bookings/components/booking-list-item";
import { getMyRequests } from "@/features/bookings/queries";
import { requireUser } from "@/lib/auth";
import { BOOKING_STATUS_LABELS } from "@/lib/constants";
import type { BookingStatus } from "@/types/app";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

export const metadata: Metadata = { title: PAGE_NAMES.myRequests };

const STATUSES: BookingStatus[] = ["pending", "accepted", "rejected", "cancelled"];

export default async function MyRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser("/dashboard/requests");
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status);
  const all = await getMyRequests(user.id);
  const shown = status ? all.filter((b) => b.status === status) : all;
  const count = (s: BookingStatus) => all.filter((b) => b.status === s).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={PAGE_NAMES.myRequests}
        description="Booking requests you've sent and their status."
        actions={
          <Button asChild>
            <Link href="/explore">Find a space</Link>
          </Button>
        }
      />
      <LinkTabs
        label="Filter by status"
        tabs={[
          { href: "/dashboard/requests", label: "All", count: all.length, active: !status },
          ...STATUSES.map((s) => ({
            href: `/dashboard/requests?status=${s}`,
            label: BOOKING_STATUS_LABELS[s],
            count: count(s),
            active: status === s,
          })),
        ]}
      />
      {shown.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={status ? `No ${BOOKING_STATUS_LABELS[status].toLowerCase()} requests` : "You haven't requested a space yet"}
          description={status ? "Try another tab." : "Browse spaces and send a request. The provider will accept or decline it."}
          action={
            !status && (
              <Button asChild>
                <Link href={ROUTES.explore}>{PAGE_NAMES.explore}</Link>
              </Button>
            )
          }
        />
      ) : (
        <BookingList>
          {shown.map((b) => (
            <BookingListItem
              key={b.id}
              item={{
                id: b.id,
                href: `/dashboard/requests/${b.id}`,
                spaceName: b.spaces?.space_name ?? "Space no longer available",
                cover: b.cover,
                bookingDate: b.booking_date,
                startTime: b.start_time,
                endTime: b.end_time,
                timezone: b.spaces?.timezone ?? "Asia/Kolkata",
                status: b.status,
                attendees: b.expected_attendees,
                subtitle: b.spaces ? (
                  <span className="text-muted-foreground">
                    {b.spaces.neighbourhood}, {b.spaces.city}
                  </span>
                ) : null,
              }}
            />
          ))}
        </BookingList>
      )}
    </div>
  );
}
