import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { ActionForm } from "@/components/common/action-form";
import { ListingStatusBadge, ReportStatusBadge, VerificationRequestBadge } from "@/components/common/status-badges";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewListing, revokeVerification } from "@/features/admin/actions";
import { BackLink, Facts, RowList, Section } from "@/features/admin/components/admin-ui";
import { AuditList } from "@/features/admin/components/audit-list";
import { getAdminListing, getAuditLog } from "@/features/admin/queries";
import { PhotoGallery } from "@/features/spaces/components/photo-gallery";
import { WomenBadges } from "@/features/spaces/components/women-badges";
import { isPlatformVerified } from "@/features/verification/status";
import { requireAdmin } from "@/lib/auth";
import {
  CATEGORY_LABELS,
  FACILITY_LABELS,
  PRIVACY_FEATURE_LABELS,
  REPORT_CATEGORY_LABELS,
  REVIEW_ACTION_LABELS,
  SECURITY_FEATURE_LABELS,
  VERIFICATION_CLAIM_LABELS,
} from "@/lib/constants";
import { formatDateTime, formatPrice } from "@/lib/format";
import { ROUTES } from "@/lib/navigation";
import { PURPOSE_LABELS } from "@/lib/taxonomy";
import { isUuid } from "@/schemas/common";

export const metadata: Metadata = { title: "Review a listing" };

export default async function AdminListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`${ROUTES.adminListings}/${id}`);
  const data = isUuid(id) ? await getAdminListing(id) : null;
  if (!data) notFound();
  const { space, photos, women, review, location, reports, verifications, slotCount } = data;
  const audit = await getAuditLog({ entityId: space.id });
  const verified = isPlatformVerified(women);
  const pending = space.listing_status === "pending_approval";
  const edited = space.listing_status === "published" && review.editedSinceReview;
  const canDecide = pending || space.listing_status === "published";
  const womenDetails = women
    ? [
        ...women.privacy_features.map((f) => PRIVACY_FEATURE_LABELS[f]),
        ...women.security_features.map((f) => SECURITY_FEATURE_LABELS[f]),
        women.washroom_available && "Washroom",
        women.childcare_available && "Childcare",
        women.menstrual_hygiene_available && "Menstrual hygiene products",
      ].filter(Boolean).join(", ")
    : "";

  return (
    <div className="space-y-8">
      <BackLink href={ROUTES.adminListings}>Listings</BackLink>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <ListingStatusBadge status={space.listing_status} />
            {women && <WomenBadges womenFriendly={women.women_friendly} womenOnly={women.women_only} womenLed={women.women_led_provider} verified={verified} />}
          </div>
          <h1 className="text-page">{space.space_name}</h1>
        </div>
        <Button asChild variant="outline">
          <Link href={`/spaces/${space.id}`}>
            <ExternalLink /> See as a visitor
          </Link>
        </Button>
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-8">
          <PhotoGallery photos={photos} name={space.space_name} />
          <Facts
            items={[
              ["Description", space.description],
              ["Type", CATEGORY_LABELS[space.category]],
              ["Area", `${space.neighbourhood}, ${space.city}, ${space.state}`],
              ["Private address", location && `${location.address}, ${location.postal_code}`],
              ["Capacity", `${space.capacity} people`],
              ["Price", formatPrice(space.pricing_type, space.price_amount, space.pricing_unit, space.currency)],
              ["Facilities", space.facilities.map((f) => FACILITY_LABELS[f]).join(", ")],
              ["Resources", space.resources.join(", ")],
              ["Activities", space.suitable_purposes.map((p) => PURPOSE_LABELS[p]).join(", ")],
              ["House rules", space.usage_rules],
              ["Women-focused details", womenDetails],
              ["Opening times added", slotCount],
              ["Provider", space.owner && <Link href={`${ROUTES.adminUsers}/${space.owner.id}`} className="text-primary hover:underline">{space.owner.full_name || space.owner.email}</Link>],
              ["Organisation", space.organizations && <Link href={`${ROUTES.adminOrganisations}/${space.organizations.id}`} className="text-primary hover:underline">{space.organizations.organization_name}</Link>],
              ["Submitted", review.submittedAt && formatDateTime(review.submittedAt)],
              ["Approved", review.approvedAt && formatDateTime(review.approvedAt)],
            ]}
          />
          {reports.length > 0 && (
            <Section title="Reports about this listing">
              <RowList
                empty=""
                rows={reports.map((r) => ({ key: r.id, href: `${ROUTES.adminReports}/${r.id}`, title: REPORT_CATEGORY_LABELS[r.category], meta: formatDateTime(r.created_at), badge: <ReportStatusBadge status={r.status} /> }))}
              />
            </Section>
          )}
          {verifications.length > 0 && (
            <Section title="Verification requests">
              <RowList
                empty=""
                rows={verifications.map((v) => ({
                  key: v.id,
                  href: `${ROUTES.adminVerifications}/${v.id}`,
                  title: VERIFICATION_CLAIM_LABELS[v.claim],
                  meta: v.submitted_at && formatDateTime(v.submitted_at),
                  badge: <VerificationRequestBadge status={v.status} />,
                }))}
              />
            </Section>
          )}
          <Section title="Review history">
            {review.reviews.length === 0 ? (
              <p className="text-sm text-muted-foreground">Not reviewed yet.</p>
            ) : (
              <ol className="space-y-3 border-l pl-4 text-sm">
                {review.reviews.map((r) => (
                  <li key={r.id}>
                    <span className="font-medium">{REVIEW_ACTION_LABELS[r.action] ?? r.action}</span>{" "}
                    <time dateTime={r.created_at} className="text-muted-foreground">{formatDateTime(r.created_at)}</time>
                    {r.comments && <p className="break-words whitespace-pre-line">{r.comments}</p>}
                  </li>
                ))}
              </ol>
            )}
          </Section>
          {audit.rows.length > 0 && (
            <Section title="Administrator actions">
              <AuditList entries={audit.rows} showEntity={false} />
            </Section>
          )}
        </div>

        <aside className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <section className="space-y-4 rounded-lg border bg-card p-5" aria-labelledby="decision">
            <h2 id="decision" className="text-subsection">Decision</h2>
            {canDecide ? (
              <>
                <p className="text-sm text-muted-foreground">
                  {pending
                    ? "Approve to make it public, or say what has to change."
                    : edited
                      ? "This public listing changed after approval. Approve the changes, or take it off the site."
                      : "This listing is approved and public. You can still take it off the site."}
                </p>
                <ActionForm
                  action={reviewListing}
                  resetOnSuccess
                  submits={[
                    ...(pending || edited ? [{ label: "Approve", intent: "approved" }] : []),
                    { label: "Request changes", intent: "changes_requested", variant: "outline" as const },
                    { label: "Reject", intent: "rejected", variant: "destructive" as const },
                  ]}
                >
                  <input type="hidden" name="spaceId" value={space.id} />
                  <Label htmlFor="comments">Message to the provider</Label>
                  <Textarea id="comments" name="comments" rows={4} maxLength={2000} />
                  <p className="text-xs text-muted-foreground">Required unless you approve.</p>
                </ActionForm>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">There is nothing to decide until the provider submits this listing.</p>
            )}
          </section>
          {verified && (
            <section className="space-y-4 rounded-lg border bg-card p-5" aria-labelledby="revoke">
              <h2 id="revoke" className="text-subsection">Platform Verified</h2>
              {women?.verified_until && <p className="text-sm text-muted-foreground">Valid until {formatDateTime(women.verified_until)}.</p>}
              <ActionForm action={revokeVerification} submits={[{ label: "Remove verification", variant: "destructive" }]}>
                <input type="hidden" name="spaceId" value={space.id} />
                <Label htmlFor="reason">Reason</Label>
                <Textarea id="reason" name="reason" rows={3} minLength={5} maxLength={1000} required />
              </ActionForm>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
