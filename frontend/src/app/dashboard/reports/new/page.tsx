import type { Metadata } from "next";
import { NativeSelect } from "@/components/ui/native-controls";
import { Textarea } from "@/components/ui/textarea";
import { ActionForm } from "@/components/common/action-form";
import { PageHeader } from "@/components/common/page-header";
import { submitReport } from "@/features/reports/actions";
import { getReportSubject } from "@/features/reports/queries";
import { REPORT_CATEGORIES } from "@/features/reports/schemas";
import { requireUser } from "@/lib/auth";
import { REPORT_CATEGORY_LABELS } from "@/lib/constants";
import { formatDate, formatTimeRange } from "@/lib/format";
import { ROUTES } from "@/lib/navigation";
import { isUuid } from "@/schemas/common";

export const metadata: Metadata = { title: "Report a problem" };

export default async function NewReportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const uuid = (v: string | string[] | undefined) => (typeof v === "string" && isUuid(v) ? v : null);
  const spaceId = uuid(sp.space);
  const bookingId = uuid(sp.booking);
  const query = bookingId ? `?booking=${bookingId}` : spaceId ? `?space=${spaceId}` : "";
  await requireUser(`${ROUTES.newReport}${query}`);
  const subject = await getReportSubject(spaceId, bookingId);
  const categories = subject ? REPORT_CATEGORIES : (["other"] as const);

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Report a problem" description="Your report goes to the platform team only. The provider is not told who sent it." />
      <p className="rounded-lg bg-warning-soft px-4 py-3 text-sm text-warning-foreground">
        If anyone is in danger, contact the local emergency services first (112 in India). This form is not monitored around the clock.
      </p>
      <p className="text-sm">
        {subject ? (
          <>
            About <strong>{subject.spaceName}</strong>
            {subject.booking && `, booking on ${formatDate(subject.booking.booking_date)}, ${formatTimeRange(subject.booking.start_time, subject.booking.end_time)}`}
          </>
        ) : (
          "This is a general report. To report a listing or a booking, use “Report a problem” on its own page."
        )}
      </p>
      <ActionForm action={submitReport} submits={[{ label: "Send report" }]}>
        <input type="hidden" name="spaceId" value={subject && !subject.booking ? subject.spaceId : ""} />
        <input type="hidden" name="bookingId" value={subject?.booking?.id ?? ""} />
        <div className="space-y-1.5">
          <label htmlFor="category" className="text-sm font-medium">What is the problem?</label>
          <NativeSelect id="category" name="category" required defaultValue={subject?.booking ? "booking_problem" : subject ? "" : "other"}>
            {subject && <option value="" disabled>Choose one</option>}
            {categories.map((c) => (
              <option key={c} value={c}>{REPORT_CATEGORY_LABELS[c]}</option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="report-description" className="text-sm font-medium">What happened?</label>
          <Textarea id="report-description" name="description" rows={6} required minLength={20} maxLength={3000} placeholder="What did you expect, and what was different? Include dates if you can." />
        </div>
      </ActionForm>
    </div>
  );
}
