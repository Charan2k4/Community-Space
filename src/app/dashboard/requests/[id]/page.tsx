import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { BookingDetailView } from "@/features/bookings/components/booking-detail-view";
import { getBookingDetail } from "@/features/bookings/queries";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/schemas/common";

export const metadata: Metadata = { title: "Booking request" };

export default async function RequestDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/requests/${id}`);
  if (!isUuid(id)) notFound();
  const detail = await getBookingDetail(id, user);
  if (!detail) notFound();
  if (!detail.isRequester) {
    if (detail.canManage) redirect(`/dashboard/bookings/${id}`);
    notFound();
  }
  const sp = await searchParams;
  return <BookingDetailView detail={detail} mode="requester" justSent={sp.sent === "1"} />;
}
