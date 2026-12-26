import type { Metadata } from "next";
import { PageHeader } from "@/components/common/page-header";
import { SimplePagination, pageFrom } from "@/components/common/simple-pagination";
import { OrgVerificationBadge } from "@/components/common/status-badges";
import { AdminFilters, RowList, adminHref, oneOf, param, type SearchParams } from "@/features/admin/components/admin-ui";
import { ADMIN_PAGE_SIZE, getAdminOrganizations } from "@/features/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { ORGANIZATION_TYPE_LABELS, VERIFICATION_LABELS } from "@/lib/constants";
import { pluralize } from "@/lib/format";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";
import type { VerificationStatus } from "@/types/app";

export const metadata: Metadata = { title: PAGE_NAMES.organisations };

const STATUSES = Object.keys(VERIFICATION_LABELS) as VerificationStatus[];
/** PostgREST returns an embedded count as `[{ count }]`. */
const countOf = (rows: { count: number }[]) => rows[0]?.count ?? 0;

export default async function AdminOrganizationsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin(ROUTES.adminOrganisations);
  const sp = await searchParams;
  const q = param(sp.q);
  const page = pageFrom(sp.page);
  const status = oneOf(param(sp.status), STATUSES, null);
  const { rows, total } = await getAdminOrganizations({ q, status, page });

  return (
    <div className="space-y-6">
      <PageHeader title={PAGE_NAMES.organisations} description="NGOs, institutions, businesses and groups that share or book spaces." />
      <AdminFilters
        action={ROUTES.adminOrganisations}
        search={{ label: "Organisation name", value: q }}
        selects={[{ name: "status", label: "Verification", value: status ?? "", options: [{ value: "", label: "Any status" }, ...STATUSES.map((s) => ({ value: s, label: VERIFICATION_LABELS[s] }))] }]}
      />
      <RowList
        empty="No organisations match."
        rows={rows.map((o) => ({
          key: o.id,
          href: `${ROUTES.adminOrganisations}/${o.id}`,
          title: o.organization_name,
          meta: [ORGANIZATION_TYPE_LABELS[o.organization_type], o.location, pluralize(countOf(o.organization_members), "member"), pluralize(countOf(o.spaces), "space")].filter(Boolean).join(" · "),
          badge: <OrgVerificationBadge status={o.verification_status} />,
        }))}
      />
      <SimplePagination page={page} total={total} pageSize={ADMIN_PAGE_SIZE} href={(p) => adminHref(ROUTES.adminOrganisations, { q, status, page: p })} />
    </div>
  );
}
