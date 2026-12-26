import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { AvailabilityManager } from "@/features/availability/components/availability-manager";
import { getAvailabilityForManager, getPublicSchedule } from "@/features/availability/queries";
import { getManagedSpace } from "@/features/spaces/queries";
import { requireUser } from "@/lib/auth";
import { TIMEZONE_OPTIONS } from "@/lib/constants";
import { SCHEDULE_DAYS } from "@/lib/schedule";
import { addDaysToDate } from "@/lib/format";

export const metadata: Metadata = { title: "Availability" };

export default async function SpaceAvailabilityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/spaces/${id}/availability`);
  const space = await getManagedSpace(id, user);
  if (!space) notFound();
  if (space.listing_status === "archived") {
    return <p className="text-sm text-muted-foreground">Archived listings can&apos;t be changed.</p>;
  }

  const today = formatInTimeZone(new Date(), space.timezone, "yyyy-MM-dd");
  const lastDate = addDaysToDate(today, SCHEDULE_DAYS);
  const [{ slots, blocks, bookings }, schedule] = await Promise.all([
    getAvailabilityForManager(space.id, today),
    getPublicSchedule(space.id, today, lastDate),
  ]);
  const timezoneLabel = TIMEZONE_OPTIONS.find((t) => t.value === space.timezone)?.label ?? space.timezone;

  return (
    <AvailabilityManager
      spaceId={space.id}
      today={today}
      lastDate={lastDate}
      schedule={schedule}
      timezoneLabel={timezoneLabel}
      slots={slots}
      blocks={blocks}
      bookings={bookings}
    />
  );
}
