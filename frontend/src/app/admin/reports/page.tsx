import type { Metadata } from "next";
import { PageHeader } from "@/components/common/page-header";
import { SimplePagination, pageFrom } from "@/components/common/simple-pagination";
import { ReportStatusBadge } from "@/components/common/status-badges";
import { AdminFilters, RowList, adminHref, oneOf, param, type SearchParams } from "@/features/admin/components/admin-ui";
import { ADMIN_PAGE_SIZE, getAdminReports } from "@/features/admin/queries";
import { REPORT_CATEGORIES, REPORT_STATUSES } from "@/features/reports/schemas";
import { requireAdmin } from "@/lib/auth";
import { REPORT_CATEGORY_LABELS, REPORT_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { ROUTES } from "@/lib/navigation";

export const metadata: Metadata = { title: "Reports" };

export default async function AdminReportsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin(ROUTES.adminReports);
  const sp = await searchParams;
  const page = pageFrom(sp.page);
  const status = oneOf(param(sp.status), ["open", "all", ...REPORT_STATUSES] as const, "open");
  const category = oneOf(param(sp.category), REPORT_CATEGORIES, null);
  const { rows, total } = await getAdminReports({ status, category, page });

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Problems and complaints sent by users. Reporters are never named to the provider." />
      <AdminFilters
        action={ROUTES.adminReports}
        selects={[
          { name: "status", label: "Status", value: status, options: [{ value: "open", label: "Open" }, { value: "all", label: "All" }, ...REPORT_STATUSES.map((s) => ({ value: s, label: REPORT_STATUS_LABELS[s] }))] },
          { name: "category", label: "Category", value: category ?? "", options: [{ value: "", label: "Any category" }, ...REPORT_CATEGORIES.map((c) => ({ value: c, label: REPORT_CATEGORY_LABELS[c] }))] },
        ]}
      />
      <RowList
        empty={status === "open" && !category ? "No open reports." : "No reports match."}
        rows={rows.map((r) => ({
          key: r.id,
          href: `${ROUTES.adminReports}/${r.id}`,
          title: REPORT_CATEGORY_LABELS[r.category],
          meta: (
            <>
              <span className="line-clamp-1">{r.description}</span>
              {r.spaces?.space_name ?? "Not about a listing"} · {formatDateTime(r.created_at)}
            </>
          ),
          badge: <ReportStatusBadge status={r.status} />,
        }))}
      />
      <SimplePagination page={page} total={total} pageSize={ADMIN_PAGE_SIZE} href={(p) => adminHref(ROUTES.adminReports, { status, category, page: p })} />
    </div>
  );
}
