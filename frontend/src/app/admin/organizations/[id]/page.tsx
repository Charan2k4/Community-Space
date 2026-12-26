import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/common/action-form";
import { ListingStatusBadge, OrgVerificationBadge } from "@/components/common/status-badges";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewOrganization } from "@/features/admin/actions";
import { BackLink, Facts, RowList, Section } from "@/features/admin/components/admin-ui";
import { AuditList } from "@/features/admin/components/audit-list";
import { getAdminOrganization, getAuditLog } from "@/features/admin/queries";
import { getOrganizationReviews } from "@/features/organizations/queries";
import { requireAdmin } from "@/lib/auth";
import { MEMBERSHIP_ROLE_LABELS, ORGANIZATION_TYPE_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";
import { isUuid } from "@/schemas/common";

export const metadata: Metadata = { title: "Organisation" };

export default async function AdminOrganizationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`${ROUTES.adminOrganisations}/${id}`);
  const data = isUuid(id) ? await getAdminOrganization(id) : null;
  if (!data) notFound();
  const { organization: org, members, spaces } = data;
  const [reviews, audit] = await Promise.all([getOrganizationReviews(org.id), getAuditLog({ entityType: "organization", entityId: org.id })]);
  const request = reviews.find((r) => r.status === "pending");
  const verified = org.verification_status === "verified";

  return (
    <div className="space-y-8">
      <BackLink href={ROUTES.adminOrganisations}>{PAGE_NAMES.organisations}</BackLink>
      <div className="space-y-2">
        <OrgVerificationBadge status={org.verification_status} />
        <h1 className="text-3xl break-words sm:text-4xl">{org.organization_name}</h1>
      </div>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-8">
          <Facts
            items={[
              ["Type", ORGANIZATION_TYPE_LABELS[org.organization_type]],
              ["Description", org.description],
              ["Location", org.location],
              ["Email", org.email],
              ["Phone", org.phone],
              ["Website", org.website],
              ["Registered", formatDateTime(org.created_at)],
              ["Note with the request", org.verification_status === "pending" && request?.comments],
            ]}
          />
          <Section title="Spaces">
            <RowList empty="No spaces are listed under this organisation." rows={spaces.map((s) => ({ key: s.id, href: `${ROUTES.adminListings}/${s.id}`, title: s.space_name, meta: s.city, badge: <ListingStatusBadge status={s.listing_status} /> }))} />
          </Section>
          <Section title="Members">
            <RowList empty="No members." rows={members.filter((m) => m.profile).map((m) => ({ key: m.id, href: `${ROUTES.adminUsers}/${m.profile!.id}`, title: m.profile!.full_name || m.profile!.email, meta: `${m.profile!.email} · ${MEMBERSHIP_ROLE_LABELS[m.membership_role]}` }))} />
          </Section>
          {audit.rows.length > 0 && (
            <Section title="Administrator actions">
              <AuditList entries={audit.rows} showEntity={false} />
            </Section>
          )}
        </div>
        <aside className="xl:sticky xl:top-24 xl:self-start">
          <section className="space-y-4 rounded-lg border bg-card p-5" aria-labelledby="decision">
            <h2 id="decision" className="text-xl">Verification</h2>
            <p className="text-sm text-muted-foreground">
              {verified ? "This organisation is verified." : "Verify only after confirming the organisation through its registration, website or office."}
            </p>
            <ActionForm
              action={reviewOrganization}
              resetOnSuccess
              submits={
                verified
                  ? [{ label: "Remove verification", intent: "unverified", variant: "destructive" }]
                  : [
                      { label: "Verify", intent: "verified" },
                      ...(org.verification_status === "rejected" ? [] : [{ label: "Decline", intent: "rejected", variant: "destructive" as const }]),
                    ]
              }
            >
              <input type="hidden" name="organizationId" value={org.id} />
              <Label htmlFor="comments">Message to the organisation</Label>
              <Textarea id="comments" name="comments" rows={3} maxLength={2000} />
              <p className="text-xs text-muted-foreground">{verified ? "Required." : "Required if you decline."}</p>
            </ActionForm>
          </section>
        </aside>
      </div>
    </div>
  );
}
