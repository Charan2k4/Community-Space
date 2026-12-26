import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ReportStatusBadge } from "@/components/common/status-badges";
import { getMyReport } from "@/features/reports/queries";
import { requireUser } from "@/lib/auth";
import { REPORT_CATEGORY_LABELS } from "@/lib/constants";
import { formatDate, formatDateTime, formatTimeRange } from "@/lib/format";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";
import { isUuid } from "@/schemas/common";

export const metadata: Metadata = { title: "Report" };

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`${ROUTES.reports}/${id}`);
  const report = isUuid(id) ? await getMyReport(id, user.id) : null;
  if (!report) notFound();
  return (
    <div className="max-w-2xl space-y-6">
      <Link href={ROUTES.reports} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> {PAGE_NAMES.reports}
      </Link>
      <div className="space-y-2">
        <ReportStatusBadge status={report.status} />
        <h1 className="text-3xl">{REPORT_CATEGORY_LABELS[report.category]}</h1>
        <p className="text-sm text-muted-foreground">
          Sent {formatDateTime(report.created_at)}
          {report.spaces && <> about {report.spaces.listing_status === "published" ? <Link href={`/spaces/${report.spaces.id}`} className="text-primary hover:underline">{report.spaces.space_name}</Link> : report.spaces.space_name}</>}
          {report.bookings && `, booking on ${formatDate(report.bookings.booking_date)}, ${formatTimeRange(report.bookings.start_time, report.bookings.end_time)}`}
        </p>
      </div>
      <p className="break-words whitespace-pre-line">{report.description}</p>
      <section className="rounded-lg border bg-card p-5">
        <h2 className="mb-1 font-sans text-base font-semibold">Response from the platform team</h2>
        {report.resolution ? (
          <>
            <p className="break-words whitespace-pre-line">{report.resolution}</p>
            {report.resolved_at && <p className="mt-2 text-sm text-muted-foreground">{formatDateTime(report.resolved_at)}</p>}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No response yet. You will get a notification when there is an update.</p>
        )}
      </section>
    </div>
  );
}
