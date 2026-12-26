import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/common/action-form";
import { RoleBadges } from "@/components/common/role-badges";
import { BookingStatusBadge, ListingStatusBadge, ReportStatusBadge } from "@/components/common/status-badges";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { setAccountRestriction } from "@/features/admin/actions";
import { BackLink, Facts, RowList, Section } from "@/features/admin/components/admin-ui";
import { AuditList } from "@/features/admin/components/audit-list";
import { getAdminUserDetail, getAuditLog } from "@/features/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { MEMBERSHIP_ROLE_LABELS, REPORT_CATEGORY_LABELS } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/format";
import { ROUTES } from "@/lib/navigation";
import { isUuid } from "@/schemas/common";

export const metadata: Metadata = { title: "User" };

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`${ROUTES.adminUsers}/${id}`);
  const data = isUuid(id) ? await getAdminUserDetail(id) : null;
  if (!data) notFound();
  const { profile, roles, restriction, memberships, spaces, bookings, bookingCount, reports } = data;
  const audit = await getAuditLog({ entityType: "account", entityId: id });

  return (
    <div className="space-y-8">
      <BackLink href={ROUTES.adminUsers}>Users</BackLink>
      <div className="space-y-3">
        <h1 className="text-3xl break-words sm:text-4xl">{profile.full_name || profile.email}</h1>
        <RoleBadges roles={roles} label="Roles" />
      </div>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-8">
          <Facts
            items={[
              ["Email", profile.email],
              ["Phone", profile.phone],
              ["Location", profile.general_location],
              ["Joined", formatDateTime(profile.created_at)],
              ["Booking requests", bookingCount],
            ]}
          />
          {memberships.length > 0 && (
            <Section title="Organisations">
              <RowList empty="" rows={memberships.filter((m) => m.organizations).map((m) => ({ key: m.organizations!.id, href: `${ROUTES.adminOrganisations}/${m.organizations!.id}`, title: m.organizations!.organization_name, meta: MEMBERSHIP_ROLE_LABELS[m.membership_role] }))} />
            </Section>
          )}
          {spaces.length > 0 && (
            <Section title="Listings">
              <RowList empty="" rows={spaces.map((s) => ({ key: s.id, href: `${ROUTES.adminListings}/${s.id}`, title: s.space_name, badge: <ListingStatusBadge status={s.listing_status} /> }))} />
            </Section>
          )}
          <Section title="Recent booking requests">
            <RowList
              empty="This person has not requested a booking."
              rows={bookings.map((b) => ({ key: b.id, href: b.spaces ? `${ROUTES.adminListings}/${b.spaces.id}` : ROUTES.adminListings, title: b.spaces?.space_name ?? "Listing", meta: formatDate(b.booking_date), badge: <BookingStatusBadge status={b.status} /> }))}
            />
          </Section>
          {reports.length > 0 && (
            <Section title="Reports sent">
              <RowList empty="" rows={reports.map((r) => ({ key: r.id, href: `${ROUTES.adminReports}/${r.id}`, title: REPORT_CATEGORY_LABELS[r.category], meta: formatDateTime(r.created_at), badge: <ReportStatusBadge status={r.status} /> }))} />
            </Section>
          )}
          {audit.rows.length > 0 && (
            <Section title="Administrator actions">
              <AuditList entries={audit.rows} showEntity={false} />
            </Section>
          )}
        </div>
        <aside className="xl:sticky xl:top-24 xl:self-start">
          <section className="space-y-4 rounded-lg border bg-card p-5" aria-labelledby="access">
            <h2 id="access" className="text-xl">Account access</h2>
            {roles.includes("admin") ? (
              <p className="text-sm text-muted-foreground">Administrator accounts can&apos;t be restricted here.</p>
            ) : restriction ? (
              <>
                <p className="text-sm">
                  Restricted since {formatDateTime(restriction.created_at)}. Reason given: {restriction.reason}
                </p>
                <ActionForm action={setAccountRestriction} submits={[{ label: "Restore account", intent: "restore" }]}>
                  <input type="hidden" name="userId" value={profile.id} />
                  <Label htmlFor="reason">Note for the audit log (optional)</Label>
                  <Textarea id="reason" name="reason" rows={2} maxLength={1000} />
                </ActionForm>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  A restricted person can sign in and read, but not book, list or change anything. Their own public listings are taken off the site.
                </p>
                <ActionForm action={setAccountRestriction} submits={[{ label: "Restrict account", intent: "restrict", variant: "destructive" }]}>
                  <input type="hidden" name="userId" value={profile.id} />
                  <Label htmlFor="reason">Reason (the person can read it)</Label>
                  <Textarea id="reason" name="reason" rows={3} minLength={5} maxLength={1000} required />
                </ActionForm>
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
