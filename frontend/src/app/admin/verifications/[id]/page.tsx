import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/common/action-form";
import { ConfirmAction } from "@/components/common/confirm-action";
import { VerificationRequestBadge } from "@/components/common/status-badges";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CheckOption, NativeSelect } from "@/components/ui/native-controls";
import { Textarea } from "@/components/ui/textarea";
import { decideVerification, startVerificationReview } from "@/features/admin/actions";
import { BackLink, Facts, Section } from "@/features/admin/components/admin-ui";
import { AuditList } from "@/features/admin/components/audit-list";
import { getAuditLog } from "@/features/admin/queries";
import { VerificationAnswers, VerificationTimeline } from "@/features/verification/components/verification-record";
import { getChecklist, getVerificationDetails, getVerificationRequest } from "@/features/verification/queries";
import { requireAdmin } from "@/lib/auth";
import { VERIFICATION_CLAIM_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { ROUTES } from "@/lib/navigation";
import { isUuid } from "@/schemas/common";

export const metadata: Metadata = { title: "Review a verification request" };

export default async function AdminVerificationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`${ROUTES.adminVerifications}/${id}`);
  const request = isUuid(id) ? await getVerificationRequest(id) : null;
  if (!request) notFound();
  const [checklist, details, audit] = await Promise.all([
    getChecklist({ includeInactive: true }),
    getVerificationDetails(id),
    getAuditLog({ entityType: "verification", entityId: id }),
  ]);
  const open = request.status === "pending" || request.status === "under_review";
  const asked = checklist.filter((i) => i.is_active && (i.claim === null || i.claim === request.claim));

  return (
    <div className="space-y-8">
      <BackLink href={ROUTES.adminVerifications}>Verification</BackLink>
      <div className="space-y-2">
        <VerificationRequestBadge status={request.status} expired={request.status === "verified" && Boolean(request.valid_until && new Date(request.valid_until) < new Date())} />
        <h1 className="text-3xl sm:text-4xl">{request.spaces?.space_name}</h1>
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-8">
          <Facts
            items={[
              ["Asks to be verified as", VERIFICATION_CLAIM_LABELS[request.claim]],
              ["Listing", request.spaces && <Link href={`${ROUTES.adminListings}/${request.spaces.id}`} className="text-primary hover:underline">{request.spaces.space_name}, {request.spaces.city}</Link>],
              ["Organisation", request.spaces?.organizations?.organization_name],
              ["Submitted", request.submitted_at && formatDateTime(request.submitted_at)],
              ["Decided", request.decided_at && formatDateTime(request.decided_at)],
              ["Valid until", request.valid_until && formatDateTime(request.valid_until)],
              ["Provider's note", request.provider_note],
            ]}
          />
          <Section title="Checklist answers and evidence">
            <VerificationAnswers items={checklist} details={details} missing={request.missing_requirements} />
          </Section>
          <Section title="History">
            <VerificationTimeline events={details.events} />
            <AuditList entries={audit.rows} showEntity={false} />
          </Section>
        </div>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <section className="space-y-4 rounded-lg border bg-card p-5" aria-labelledby="decision">
            <h2 id="decision" className="text-xl">Decision</h2>
            {!open ? (
              <p className="text-sm text-muted-foreground">This request is not waiting for a decision.</p>
            ) : (
              <>
                {request.status === "pending" && (
                  <ConfirmAction
                    trigger={<Button variant="outline" className="w-full">Start review</Button>}
                    title="Start reviewing this request?"
                    description="The provider will see that a reviewer has started."
                    confirmLabel="Start review"
                    action={startVerificationReview.bind(null, request.id)}
                  />
                )}
                <ActionForm
                  action={decideVerification}
                  submits={[
                    { label: "Verify", intent: "verified" },
                    { label: "Request changes", intent: "changes_requested", variant: "outline" },
                    { label: "Reject", intent: "rejected", variant: "destructive" },
                  ]}
                >
                  <input type="hidden" name="requestId" value={request.id} />
                  <div className="space-y-1.5">
                    <Label htmlFor="comments">Message to the provider</Label>
                    <Textarea id="comments" name="comments" rows={4} maxLength={2000} />
                    <p className="text-xs text-muted-foreground">Required unless you verify.</p>
                  </div>
                  <details className="text-sm">
                    <summary className="cursor-pointer font-medium">Mark items that need attention</summary>
                    <div className="mt-2">
                      {asked.map((i) => <CheckOption key={i.key} variant="row" name="missing" value={i.key} label={i.title} />)}
                    </div>
                  </details>
                  <div className="space-y-1.5">
                    <Label htmlFor="validMonths">If verified, valid for</Label>
                    <NativeSelect id="validMonths" name="validMonths" defaultValue="12">
                      {[3, 6, 12, 24, 36].map((m) => <option key={m} value={m}>{m} months</option>)}
                    </NativeSelect>
                  </div>
                </ActionForm>
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
