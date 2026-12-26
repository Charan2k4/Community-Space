import type { Metadata } from "next";
import { PageHeader } from "@/components/common/page-header";
import { RoleBadges } from "@/components/common/role-badges";
import { SimplePagination, pageFrom } from "@/components/common/simple-pagination";
import { AdminFilters, RowList, adminHref, oneOf, param, type SearchParams } from "@/features/admin/components/admin-ui";
import { ADMIN_PAGE_SIZE, searchUsers } from "@/features/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants";
import { formatDate, pluralize } from "@/lib/format";
import { ROUTES } from "@/lib/navigation";
import type { AppRole } from "@/types/app";

export const metadata: Metadata = { title: "Users" };

const ROLES = Object.keys(ROLE_LABELS) as AppRole[];

export default async function AdminUsersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin(ROUTES.adminUsers);
  const sp = await searchParams;
  const q = param(sp.q);
  const page = pageFrom(sp.page);
  const role = oneOf(param(sp.role), ROLES, null);
  const restricted = param(sp.restricted) === "yes";
  const { rows, total } = await searchUsers({ q, role, restricted, page });

  return (
    <div className="space-y-6">
      <PageHeader title="Users" description="Accounts, their roles and activity. Administrators are added directly in the database, never here." />
      <AdminFilters
        action={ROUTES.adminUsers}
        search={{ label: "Name or email", value: q }}
        selects={[
          { name: "role", label: "Role", value: role ?? "", options: [{ value: "", label: "Any role" }, ...ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))] },
          { name: "restricted", label: "Account", value: restricted ? "yes" : "", options: [{ value: "", label: "All accounts" }, { value: "yes", label: "Restricted only" }] },
        ]}
      />
      <RowList
        empty="No users match."
        rows={rows.map((u) => ({
          key: u.id,
          href: `${ROUTES.adminUsers}/${u.id}`,
          title: u.full_name || u.email,
          meta: `${u.email} · joined ${formatDate(u.created_at.slice(0, 10), "d MMM yyyy")} · ${pluralize(Number(u.booking_count), "booking request")}, ${pluralize(Number(u.listing_count), "listing")}, ${pluralize(Number(u.organization_count), "organisation")}`,
          badge: (
            <>
              {u.is_restricted && <span className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive">Restricted</span>}
              <RoleBadges roles={u.roles} size="sm" label="Roles" />
            </>
          ),
        }))}
      />
      <SimplePagination page={page} total={total} pageSize={ADMIN_PAGE_SIZE} href={(p) => adminHref(ROUTES.adminUsers, { q, role, restricted: restricted ? "yes" : null, page: p })} />
    </div>
  );
}
