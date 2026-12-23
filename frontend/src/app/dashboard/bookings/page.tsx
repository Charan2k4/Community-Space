import type { Metadata } from "next";
import Link from "next/link";
import { Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccessDenied } from "@/components/common/access-denied";
import { EmptyState } from "@/components/common/empty-state";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageHeader } from "@/components/common/page-header";
import { BookingList, BookingListItem } from "@/features/bookings/components/booking-list-item";
import { SpaceFilterSelect } from "@/features/bookings/components/space-filter-select";
import { getIncomingBookings } from "@/features/bookings/queries";
import { getManagedSpaces } from "@/features/spaces/queries";
import { hasRole, requireUser } from "@/lib/auth";
import { BOOKING_STATUS_LABELS } from "@/lib/constants";
import { isPastInTimeZone, todayInTimeZone } from "@/lib/format";
import type { BookingStatus } from "@/types/app";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

export const metadata: Metadata = { title: PAGE_NAMES.bookingRequests };

const TABS = ["pending", "upcoming", "accepted", "rejected", "cancelled"] as const;
type Tab = (typeof TABS)[number] | "all";
const TAB_LABELS: Record<Tab, string> = {
  all: "All",
  pending: "Needs decision",
  upcoming: "Upcoming",
  accepted: BOOKING_STATUS_LABELS.accepted,
  rejected: BOOKING_STATUS_LABELS.rejected,
  cancelled: BOOKING_STATUS_LABELS.cancelled,
};

export default async function IncomingBookingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser("/dashboard/bookings");
  if (!hasRole(user, "owner") && !hasRole(user, "organization_representative")) {
    return (
      <AccessDenied
        title="Booking requests are for space providers"
        description="Turn on provider features from your profile to list spaces and receive requests."
        action={
          <Button asChild size="lg">
            <Link href="/dashboard/profile#roles">Go to profile</Link>
          </Button>
        }
      />
    );
  }

  const sp = await searchParams;
  const tab: Tab = TABS.find((t) => t === sp.status) ?? (sp.status === "all" ? "all" : "pending");
  const spaceId = typeof sp.space === "string" ? sp.space : undefined;
  const today = todayInTimeZone();
  const [all, spaces] = await Promise.all([getIncomingBookings(user.id, { spaceId }), getManagedSpaces(user.id)]);

  const tz = (b: (typeof all)[number]) => b.spaces?.timezone ?? "Asia/Kolkata";
  const isOpenPending = (b: (typeof all)[number]) => b.status === "pending" && !isPastInTimeZone(b.booking_date, b.start_time, tz(b));
  const isUpcoming = (b: (typeof all)[number]) => b.status === "accepted" && b.booking_date >= today && !isPastInTimeZone(b.booking_date, b.end_time, tz(b));
  const filters: Record<Tab, (b: (typeof all)[number]) => boolean> = {
    all: () => true,
    pending: isOpenPending,
    upcoming: isUpcoming,
    accepted: (b) => b.status === "accepted",
    rejected: (b) => b.status === "rejected",
    cancelled: (b) => b.status === "cancelled",
  };
  const shown = all.filter(filters[tab]);
  if (tab === "pending" || tab === "upcoming") {
    shown.sort((a, b) => (a.booking_date + a.start_time).localeCompare(b.booking_date + b.start_time));
  }
  const href = (t: Tab) => {
    const p = new URLSearchParams({ status: t });
    if (spaceId) p.set("space", spaceId);
    return `/dashboard/bookings?${p}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader title={PAGE_NAMES.bookingRequests} description="Requests for spaces you manage, yourself or through an organisation." />
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <LinkTabs
          label="Filter by status"
          tabs={(["pending", "upcoming", "accepted", "rejected", "cancelled", "all"] as Tab[]).map((t) => ({
            href: href(t),
            label: TAB_LABELS[t],
            count: all.filter(filters[t]).length,
            active: tab === t,
          }))}
        />
        {spaces.length > 1 && (
          <SpaceFilterSelect spaces={spaces.map((s) => ({ id: s.id, name: s.space_name }))} value={spaceId ?? "all"} status={tab} />
        )}
      </div>
      {shown.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={tab === "pending" ? "No requests need your decision" : "Nothing here yet"}
          description={
            spaces.length === 0
              ? "List a space and add availability to start receiving requests."
              : "New requests appear here as soon as someone books one of your spaces."
          }
          action={
            spaces.length === 0 && (
              <Button asChild>
                <Link href={ROUTES.newSpace}>{PAGE_NAMES.listSpace}</Link>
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
                href: `/dashboard/bookings/${b.id}`,
                spaceName: b.spaces?.space_name ?? "Space",
                cover: b.cover,
                bookingDate: b.booking_date,
                startTime: b.start_time,
                endTime: b.end_time,
                timezone: tz(b),
                status: b.status as BookingStatus,
                attendees: b.expected_attendees,
                subtitle: (
                  <span className="text-muted-foreground">
                    {b.requester?.full_name || "Deleted account"}
                    {b.organizations ? ` · ${b.organizations.organization_name}` : ""}
                  </span>
                ),
              }}
            />
          ))}
        </BookingList>
      )}
    </div>
  );
}
