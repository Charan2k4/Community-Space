import type { Metadata } from "next";
import { PageHeader } from "@/components/common/page-header";
import { SimplePagination, pageFrom } from "@/components/common/simple-pagination";
import { VerificationRequestBadge } from "@/components/common/status-badges";
import { AdminFilters, RowList, adminHref, oneOf, param, type SearchParams } from "@/features/admin/components/admin-ui";
import { ADMIN_PAGE_SIZE, getAdminVerifications, type VerificationFilter } from "@/features/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { VERIFICATION_CLAIM_LABELS, VERIFICATION_REQUEST_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { ROUTES } from "@/lib/navigation";

export const metadata: Metadata = { title: "Verification" };

const STATUSES = ["pending", "under_review", "changes_requested", "verified", "rejected", "withdrawn"] as const;

export default async function AdminVerificationsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin(ROUTES.adminVerifications);
  const sp = await searchParams;
  const page = pageFrom(sp.page);
  const filter: VerificationFilter = oneOf(param(sp.status), ["open", "all", ...STATUSES] as const, "open");
  const { rows, total } = await getAdminVerifications({ filter, page });
  const now = new Date();

  return (
    <div className="space-y-6">
      <PageHeader title="Verification" description="Requests to confirm that a space is women-friendly or women-only. Verify only what the answers and evidence support." />
      <AdminFilters
        action={ROUTES.adminVerifications}
        selects={[
          {
            name: "status",
            label: "Status",
            value: filter,
            options: [{ value: "open", label: "Waiting for a decision" }, { value: "all", label: "All" }, ...STATUSES.map((s) => ({ value: s, label: VERIFICATION_REQUEST_LABELS[s] }))],
          },
        ]}
      />
      <RowList
        empty={filter === "open" ? "No verification requests are waiting." : "No requests match."}
        rows={rows.map((r) => ({
          key: r.id,
          href: `${ROUTES.adminVerifications}/${r.id}`,
          title: r.spaces?.space_name ?? "Listing",
          meta: `${VERIFICATION_CLAIM_LABELS[r.claim]} · ${r.spaces?.city ?? ""}${r.submitted_at ? ` · submitted ${formatDateTime(r.submitted_at)}` : ""}`,
          badge: <VerificationRequestBadge status={r.status} expired={r.status === "verified" && Boolean(r.valid_until && new Date(r.valid_until) < now)} />,
        }))}
      />
      <SimplePagination page={page} total={total} pageSize={ADMIN_PAGE_SIZE} href={(p) => adminHref(ROUTES.adminVerifications, { status: filter, page: p })} />
    </div>
  );
}
