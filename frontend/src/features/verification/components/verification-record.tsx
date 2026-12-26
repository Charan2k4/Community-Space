import { VerificationRequestBadge } from "@/components/common/status-badges";
import { VERIFICATION_ANSWER_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ChecklistItem, VerificationDetails } from "../queries";
import { EvidenceLinks } from "./evidence-field";

/** The submitted checklist, read-only: shared by the provider's page and the administrator's review. */
export function VerificationAnswers({ items, details, missing = [] }: { items: ChecklistItem[]; details: VerificationDetails; missing?: string[] }) {
  const answered = items.filter((i) => details.responses.some((r) => r.item_key === i.key) || details.evidence.some((e) => e.item_key === i.key));
  if (answered.length === 0) return <p className="text-sm text-muted-foreground">No answers yet.</p>;
  return (
    <dl className="divide-y rounded-lg border bg-card">
      {answered.map((item) => {
        const response = details.responses.find((r) => r.item_key === item.key);
        return (
          <div key={item.key} className="grid gap-2 p-4 sm:grid-cols-[220px_minmax(0,1fr)]">
            <dt className="text-sm font-medium">
              {item.title}
              {missing.includes(item.key) && <span className="mt-1 block text-xs font-semibold text-warning-foreground">Needs attention</span>}
            </dt>
            <dd className="space-y-2 text-sm">
              {response && (
                <p>
                  <span className={cn("font-semibold", response.answer === "no" && "text-destructive")}>{VERIFICATION_ANSWER_LABELS[response.answer]}</span>
                  {response.details && <span className="break-words whitespace-pre-line text-foreground/85">. {response.details}</span>}
                </p>
              )}
              <EvidenceLinks files={details.evidence.filter((e) => e.item_key === item.key)} />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function VerificationTimeline({ events }: { events: VerificationDetails["events"] }) {
  const shown = events.filter((e) => e.status !== "draft");
  if (shown.length === 0) return null;
  return (
    <ol className="space-y-3 border-l pl-4">
      {shown.map((e) => (
        <li key={e.id} className="text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <VerificationRequestBadge status={e.status} />
            <time dateTime={e.created_at} className="text-xs text-muted-foreground">{formatDateTime(e.created_at)}</time>
          </div>
          {e.comments && <p className="mt-1 break-words whitespace-pre-line">{e.comments}</p>}
        </li>
      ))}
    </ol>
  );
}
