import type { Metadata } from "next";
import Link from "next/link";
import { Flag, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { ReportStatusBadge } from "@/components/common/status-badges";
import { getMyReports } from "@/features/reports/queries";
import { requireUser } from "@/lib/auth";
import { REPORT_CATEGORY_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

export const metadata: Metadata = { title: PAGE_NAMES.reports };

export default async function MyReportsPage() {
  const user = await requireUser(ROUTES.reports);
  const reports = await getMyReports(user.id);
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={PAGE_NAMES.reports}
        description="Problems you told the platform team about. Providers are not told who sent a report."
        actions={
          <Button asChild variant="outline">
            <Link href={ROUTES.newReport}><Plus aria-hidden="true" /> New report</Link>
          </Button>
        }
      />
      {reports.length === 0 ? (
        <EmptyState icon={Flag} title="No reports" description="If a listing or booking isn't what it should be, use “Report a problem” on its page." />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {reports.map((r) => (
            <li key={r.id}>
              <Link href={`${ROUTES.reports}/${r.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-sm hover:bg-muted/60">
                <span className="min-w-0">
                  <span className="block font-medium">{REPORT_CATEGORY_LABELS[r.category]}</span>
                  <span className="text-muted-foreground">{r.spaces?.space_name ?? "General"} · {formatDateTime(r.created_at)}</span>
                </span>
                <ReportStatusBadge status={r.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
