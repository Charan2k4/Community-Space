import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { BookingDetailView } from "@/features/bookings/components/booking-detail-view";
import { getBookingDetail } from "@/features/bookings/queries";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/schemas/common";

export const metadata: Metadata = { title: "Booking request" };

export default async function IncomingBookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/bookings/${id}`);
  if (!isUuid(id)) notFound();
  const detail = await getBookingDetail(id, user);
  if (!detail) notFound();
  if (!detail.canManage) {
    if (detail.isRequester) redirect(`/dashboard/requests/${id}`);
    notFound();
  }
  return <BookingDetailView detail={detail} mode="manager" />;
}
