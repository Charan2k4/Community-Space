import type { Metadata } from "next";
import { PageHeader } from "@/components/common/page-header";
import { SimplePagination, pageFrom } from "@/components/common/simple-pagination";
import { ListingStatusBadge } from "@/components/common/status-badges";
import { AdminFilters, RowList, adminHref, oneOf, param, type SearchParams } from "@/features/admin/components/admin-ui";
import { ADMIN_PAGE_SIZE, getAdminListings, type ListingFilter } from "@/features/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { CATEGORY_LABELS, LISTING_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { ROUTES } from "@/lib/navigation";
import type { ListingStatus } from "@/types/app";

export const metadata: Metadata = { title: "Listings" };

const STATUSES = Object.keys(LISTING_STATUS_LABELS) as ListingStatus[];

export default async function AdminListingsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin(ROUTES.adminListings);
  const sp = await searchParams;
  const q = param(sp.q);
  const page = pageFrom(sp.page);
  const filter: ListingFilter = oneOf(param(sp.status), ["review", "all", ...STATUSES] as const, "review");
  const { rows, total } = await getAdminListings({ filter, q, page });

  return (
    <div className="space-y-6">
      <PageHeader title="Listings" description="New listings become public only after approval. Approved listings that change come back here while staying public." />
      <AdminFilters
        action={ROUTES.adminListings}
        search={{ label: "Listing name", value: q }}
        selects={[
          {
            name: "status",
            label: "Status",
            value: filter,
            options: [{ value: "review", label: "Needs review" }, { value: "all", label: "All" }, ...STATUSES.map((s) => ({ value: s, label: LISTING_STATUS_LABELS[s] }))],
          },
        ]}
      />
      <RowList
        empty={filter === "review" && !q ? "No listings are waiting for review." : "No listings match."}
        rows={rows.map((s) => ({
          key: s.id,
          href: `${ROUTES.adminListings}/${s.id}`,
          title: s.space_name,
          meta: `${CATEGORY_LABELS[s.category]} in ${s.city} · ${s.organizations?.organization_name ?? s.owner?.full_name ?? "Unknown provider"} · ${s.submitted_at ? `submitted ${formatDateTime(s.submitted_at)}` : `created ${formatDateTime(s.created_at)}`}`,
          badge: (
            <>
              <ListingStatusBadge status={s.listing_status} />
              {s.listing_status === "published" && s.edited_since_review && (
                <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-medium text-warning-foreground">Changed since review</span>
              )}
            </>
          ),
        }))}
      />
      <SimplePagination page={page} total={total} pageSize={ADMIN_PAGE_SIZE} href={(p) => adminHref(ROUTES.adminListings, { status: filter, q, page: p })} />
    </div>
  );
}
