import type { Metadata } from "next";
import { PageHeader } from "@/components/common/page-header";
import { SimplePagination, pageFrom } from "@/components/common/simple-pagination";
import { AdminFilters, adminHref, oneOf, param, type SearchParams } from "@/features/admin/components/admin-ui";
import { AuditList } from "@/features/admin/components/audit-list";
import { ADMIN_PAGE_SIZE, getAuditLog } from "@/features/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { ROUTES } from "@/lib/navigation";

export const metadata: Metadata = { title: "Audit log" };

const ENTITIES = { space: "Listings", verification: "Verification", report: "Reports", organization: "Organisations", account: "Accounts", setting: "Settings", checklist: "Checklist" } as const;
type Entity = keyof typeof ENTITIES;

export default async function AdminAuditPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin(ROUTES.adminAudit);
  const sp = await searchParams;
  const page = pageFrom(sp.page);
  const entity = oneOf(param(sp.about), Object.keys(ENTITIES) as Entity[], null);
  const { rows, total } = await getAuditLog({ entityType: entity ?? undefined, page });
  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" description="Every administrator decision, recorded by the database when it is made. Entries cannot be edited." />
      <AdminFilters
        action={ROUTES.adminAudit}
        selects={[{ name: "about", label: "About", value: entity ?? "", options: [{ value: "", label: "Everything" }, ...Object.entries(ENTITIES).map(([value, label]) => ({ value, label }))] }]}
      />
      <AuditList entries={rows} />
      <SimplePagination page={page} total={total} pageSize={ADMIN_PAGE_SIZE} href={(p) => adminHref(ROUTES.adminAudit, { about: entity, page: p })} />
    </div>
  );
}
