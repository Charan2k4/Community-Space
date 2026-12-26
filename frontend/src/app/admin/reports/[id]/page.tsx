import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/common/action-form";
import { BookingStatusBadge, ListingStatusBadge, ReportStatusBadge } from "@/components/common/status-badges";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-controls";
import { Textarea } from "@/components/ui/textarea";
import { updateReport } from "@/features/admin/actions";
import { BackLink, Facts, Section } from "@/features/admin/components/admin-ui";
import { AuditList } from "@/features/admin/components/audit-list";
import { getAdminReport, getAuditLog } from "@/features/admin/queries";
import { REPORT_STATUSES } from "@/features/reports/schemas";
import { requireAdmin } from "@/lib/auth";
import { REPORT_CATEGORY_LABELS, REPORT_STATUS_LABELS } from "@/lib/constants";
import { formatDate, formatDateTime, formatTimeRange } from "@/lib/format";
import { ROUTES } from "@/lib/navigation";
import { isUuid } from "@/schemas/common";

export const metadata: Metadata = { title: "Report" };

const link = "text-primary hover:underline";

export default async function AdminReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`${ROUTES.adminReports}/${id}`);
  const data = isUuid(id) ? await getAdminReport(id) : null;
  if (!data) notFound();
  const { report, notes } = data;
  const audit = await getAuditLog({ entityType: "report", entityId: id });
  const booking = report.bookings;

  return (
    <div className="space-y-8">
      <BackLink href={ROUTES.adminReports}>Reports</BackLink>
      <div className="space-y-2">
        <ReportStatusBadge status={report.status} />
        <h1 className="text-3xl sm:text-4xl">{REPORT_CATEGORY_LABELS[report.category]}</h1>
      </div>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-8">
          <Facts
            items={[
              ["What happened", report.description],
              ["Sent", formatDateTime(report.created_at)],
              ["Reported by", report.reporter ? <Link href={`${ROUTES.adminUsers}/${report.reporter.id}`} className={link}>{report.reporter.full_name || report.reporter.email}</Link> : "Account deleted"],
              ["Listing", report.spaces && <span className="flex flex-wrap items-center gap-2"><Link href={`${ROUTES.adminListings}/${report.spaces.id}`} className={link}>{report.spaces.space_name}</Link><ListingStatusBadge status={report.spaces.listing_status} /></span>],
              ["Booking", booking && <span className="flex flex-wrap items-center gap-2">{formatDate(booking.booking_date)}, {formatTimeRange(booking.start_time, booking.end_time)} by {booking.requester?.full_name || "a user"} <BookingStatusBadge status={booking.status} /></span>],
              ["Resolution", report.resolution],
              ["Closed", report.resolved_at && formatDateTime(report.resolved_at)],
            ]}
          />
          <Section title="Internal notes" description="Seen by administrators only.">
            {notes.length === 0 ? (
              <p className="text-sm text-muted-foreground">No notes yet.</p>
            ) : (
              <ul className="divide-y rounded-lg border bg-card">
                {notes.map((n) => (
                  <li key={n.id} className="px-4 py-3 text-sm">
                    <p className="break-words whitespace-pre-line">{n.body}</p>
                    <p className="mt-1 text-muted-foreground">{n.author?.full_name || "Administrator"}, {formatDateTime(n.created_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="Administrator actions">
            <AuditList entries={audit.rows} showEntity={false} />
          </Section>
        </div>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <section className="space-y-4 rounded-lg border bg-card p-5" aria-labelledby="update">
            <h2 id="update" className="text-xl">Update this report</h2>
            <ActionForm action={updateReport} submits={[{ label: "Save" }]} resetOnSuccess>
              <input type="hidden" name="reportId" value={report.id} />
              <div className="space-y-1.5">
                <Label htmlFor="status">Status</Label>
                <NativeSelect key={report.status} id="status" name="status" defaultValue={report.status}>
                  {REPORT_STATUSES.filter((s) => s !== "submitted" || report.status === "submitted").map((s) => (
                    <option key={s} value={s}>{REPORT_STATUS_LABELS[s]}</option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="resolution">Reply to the reporter</Label>
                <Textarea id="resolution" name="resolution" rows={3} maxLength={2000} />
                <p className="text-xs text-muted-foreground">Needed to resolve or dismiss. The reporter can read it.</p>
              </div>
              {report.spaces && (
                <div className="space-y-1.5">
                  <Label htmlFor="providerMessage">Message to the provider (optional)</Label>
                  <Textarea id="providerMessage" name="providerMessage" rows={2} maxLength={500} />
                  <p className="text-xs text-muted-foreground">Do not mention who sent the report.</p>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="note">Internal note (optional)</Label>
                <Textarea id="note" name="note" rows={2} maxLength={2000} />
              </div>
            </ActionForm>
          </section>
        </aside>
      </div>
    </div>
  );
}
