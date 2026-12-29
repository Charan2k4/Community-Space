import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { NativeRadio, NativeSelect } from "@/components/ui/native-controls";
import { Textarea } from "@/components/ui/textarea";
import { ActionForm } from "@/components/common/action-form";
import { ConfirmAction } from "@/components/common/confirm-action";
import { VerificationRequestBadge } from "@/components/common/status-badges";
import { WomenBadges } from "@/features/spaces/components/women-badges";
import { getManagedSpace } from "@/features/spaces/queries";
import { saveVerification, startVerification, withdrawVerification } from "@/features/verification/actions";
import { EvidenceField } from "@/features/verification/components/evidence-field";
import { VerificationAnswers, VerificationTimeline } from "@/features/verification/components/verification-record";
import { getChecklist, getVerificationDetails, getVerificationRequests } from "@/features/verification/queries";
import { ANSWERS } from "@/features/verification/schemas";
import { isEditableRequest, isOpenRequest, isPlatformVerified, isVerificationExpired } from "@/features/verification/status";
import { requireUser } from "@/lib/auth";
import { VERIFICATION_ANSWER_LABELS, VERIFICATION_CLAIM_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import type { SpaceWomenFeatures } from "@/types/app";

export const metadata: Metadata = { title: "Verification" };

export default async function SpaceVerificationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/spaces/${id}/verification`);
  const space = await getManagedSpace(id, user);
  if (!space) notFound();
  const women = (Array.isArray(space.women) ? space.women[0] : space.women) as SpaceWomenFeatures | null;

  const [checklist, requests] = await Promise.all([getChecklist({ includeInactive: true }), getVerificationRequests(space.id)]);
  const current = requests.find((r) => isOpenRequest(r.status)) ?? requests.find((r) => r.status !== "withdrawn") ?? null;
  const details = current ? await getVerificationDetails(current.id) : null;
  const editable = current && isEditableRequest(current.status);
  const open = current && isOpenRequest(current.status);
  const verified = isPlatformVerified(women);
  const expired = isVerificationExpired(women);
  const claims = [women?.women_only && "women_only", women?.women_friendly && "women_friendly"].filter(Boolean) as ("women_only" | "women_friendly")[];
  const items = checklist.filter((i) => i.is_active && (i.claim === null || i.claim === current?.claim));

  return (
    <div className="max-w-3xl space-y-8">
      <section className="space-y-3">
        <h2 className="text-subsection">Women-focused verification</h2>
        <p className="text-muted-foreground">
          Labels such as Women-friendly are your own description of the space. Verification means the platform team has reviewed your
          answers and evidence. It is not a guarantee of anyone&apos;s safety.
        </p>
        <div className="flex flex-wrap items-center gap-3 border-y py-3 text-sm">
          <span className="font-medium">Shown publicly now:</span>
          {women && (claims.length > 0 || women.women_led_provider) ? (
            <WomenBadges womenFriendly={women.women_friendly} womenOnly={women.women_only} womenLed={women.women_led_provider} verified={verified} size="md" />
          ) : (
            <span className="text-muted-foreground">No women-focused labels</span>
          )}
          {verified && women?.verified_until && <span className="text-muted-foreground">Valid until {formatDateTime(women.verified_until)}</span>}
          {expired && <VerificationRequestBadge status="verified" expired />}
        </div>
      </section>

      {claims.length === 0 ? (
        <section className="border-t pt-5">
          <h3 className="font-sans text-base font-semibold">First, describe the space</h3>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">
            Mark the listing as women-friendly or women-only in its details. You can then ask for that to be verified.
          </p>
          <Button asChild>
            <Link href={`/dashboard/spaces/${space.id}/edit`}>Edit details</Link>
          </Button>
        </section>
      ) : (
        !open &&
        space.listing_status !== "archived" && (
          <section className="border-t pt-5">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <h3 className="font-sans text-base font-semibold">{verified ? "Renew the verification" : "Ask for verification"}</h3>
              {!current && <VerificationRequestBadge status="draft" />}
            </div>
            <ActionForm action={startVerification} submits={[{ label: "Start checklist" }]}>
              <input type="hidden" name="spaceId" value={space.id} />
              <fieldset className="space-y-2">
                <legend className="mb-2 text-sm">What should be verified?</legend>
                {claims.map((c, i) => (
                  <label key={c} className="flex items-center gap-2 text-sm">
                    <NativeRadio name="claim" value={c} defaultChecked={i === 0} /> {VERIFICATION_CLAIM_LABELS[c]}
                  </label>
                ))}
              </fieldset>
            </ActionForm>
          </section>
        )
      )}

      {current && details && (
        <section className="space-y-5" aria-labelledby="request-heading">
          <div className="flex flex-wrap items-center gap-3">
            <h3 id="request-heading" className="text-lg font-semibold">{VERIFICATION_CLAIM_LABELS[current.claim]} request</h3>
            <VerificationRequestBadge status={current.status} expired={current.status === "verified" && expired} />
          </div>

          {current.decision_comments && (
            <div className="border-l-2 border-women pl-4 text-sm">
              <p className="font-semibold">Reviewer&apos;s comments</p>
              <p className="mt-1 break-words whitespace-pre-line">{current.decision_comments}</p>
              {current.missing_requirements.length > 0 && (
                <p className="mt-2">
                  Please look at: {current.missing_requirements.map((k) => checklist.find((i) => i.key === k)?.title ?? k).join(", ")}
                </p>
              )}
            </div>
          )}

          {editable ? (
            <ActionForm
              action={saveVerification}
              submits={[
                { label: "Submit for review", intent: "submit" },
                { label: "Save for later", intent: "save", variant: "outline" },
              ]}
            >
              <input type="hidden" name="requestId" value={current.id} />
              <ol className="divide-y border-y">
                {items.map((item) => {
                  const response = details.responses.find((r) => r.item_key === item.key);
                  return (
                    <li key={item.key} className="grid gap-3 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:gap-6">
                      <div>
                        <p className="font-medium">
                          {item.title}
                          {!item.is_required && <span className="font-normal text-muted-foreground"> (optional)</span>}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">{item.guidance}</p>
                        {item.evidence_required && <p className="mt-1 text-sm font-medium text-women-foreground">Evidence needed</p>}
                      </div>
                      <div className="space-y-2">
                        <NativeSelect name={`answer_${item.key}`} defaultValue={response?.answer ?? ""} aria-label={`${item.title}: answer`}>
                          <option value="">Choose an answer</option>
                          {ANSWERS.filter((a) => a !== "not_applicable" || item.allow_not_applicable).map((a) => (
                            <option key={a} value={a}>{VERIFICATION_ANSWER_LABELS[a]}</option>
                          ))}
                        </NativeSelect>
                        <Textarea name={`details_${item.key}`} defaultValue={response?.details ?? ""} rows={2} maxLength={1500} aria-label={`${item.title}: details`} placeholder="Describe the arrangements" />
                        <EvidenceField
                          spaceId={space.id}
                          requestId={current.id}
                          itemKey={item.key}
                          itemTitle={item.title}
                          files={details.evidence.filter((e) => e.item_key === item.key)}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
              <div className="space-y-1.5">
                <label htmlFor="verification-note" className="text-sm font-medium">Note for the reviewer (optional)</label>
                <Textarea id="verification-note" name="note" rows={2} maxLength={2000} defaultValue={current.provider_note ?? ""} />
              </div>
              <p className="text-sm text-muted-foreground">
                Evidence can be photos or PDF files up to 5 MB. Only you, people who manage this space with you and platform administrators can open it.
              </p>
            </ActionForm>
          ) : (
            <VerificationAnswers items={checklist} details={details} missing={current.missing_requirements} />
          )}

          {["draft", "pending", "changes_requested"].includes(current.status) && (
            <ConfirmAction
              trigger={<Button variant="ghost" className="text-destructive hover:text-destructive">Withdraw request</Button>}
              title="Withdraw this request?"
              description="Your answers are kept for the record, but the request will not be reviewed. You can start a new one."
              confirmLabel="Withdraw"
              destructive
              action={withdrawVerification.bind(null, current.id)}
            />
          )}
          <VerificationTimeline events={details.events} />
        </section>
      )}
    </div>
  );
}
