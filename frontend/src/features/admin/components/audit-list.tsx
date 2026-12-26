import { AUDIT_ACTION_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import type { AuditEntry } from "../queries";

type Json = AuditEntry["context"];

const words = (key: string) => key.replace(/_/g, " ");

function show(value: Json | undefined): string {
  if (value === null || value === undefined || value === "") return "none";
  if (Array.isArray(value)) return value.length ? value.map(show).join(", ") : "none";
  if (typeof value === "object") return Object.entries(value).map(([k, v]) => `${words(k)}: ${show(v)}`).join("; ");
  if (typeof value === "boolean") return value ? "yes" : "no";
  return words(String(value));
}

/** Only the fields that changed, so a settings change does not print the whole setting twice. */
function changes(entry: AuditEntry): string[] {
  const before = entry.previous_state;
  const after = entry.new_state;
  const isObject = (v: Json): v is Record<string, Json | undefined> => typeof v === "object" && v !== null && !Array.isArray(v);
  if (!isObject(after)) return [];
  return Object.keys(after)
    .filter((k) => JSON.stringify(after[k]) !== JSON.stringify(isObject(before) ? before[k] : undefined))
    .map((k) => (isObject(before) ? `${words(k)}: ${show(before[k])} → ${show(after[k])}` : `${words(k)}: ${show(after[k])}`));
}

export function AuditList({ entries, showEntity = true }: { entries: AuditEntry[]; showEntity?: boolean }) {
  if (entries.length === 0) return <p className="text-sm text-muted-foreground">Nothing has been recorded yet.</p>;
  return (
    <ol className="divide-y rounded-lg border bg-card">
      {entries.map((e) => {
        const context = e.context && typeof e.context === "object" && !Array.isArray(e.context) ? Object.entries(e.context) : [];
        return (
          <li key={e.id} className="space-y-1 px-4 py-3 text-sm">
            <p className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span>
                <span className="font-medium">{AUDIT_ACTION_LABELS[e.action] ?? words(e.action.replace(".", " "))}</span>
                {showEntity && e.entity_label && <> · {e.entity_label}</>}
              </span>
              <span className="text-muted-foreground">
                {e.admin_name || "Administrator"}, <time dateTime={e.created_at}>{formatDateTime(e.created_at)}</time>
              </span>
            </p>
            {[...changes(e), ...context.map(([k, v]) => `${words(k)}: ${show(v)}`)].map((line) => (
              <p key={line} className="break-words text-muted-foreground first-letter:uppercase">{line}</p>
            ))}
          </li>
        );
      })}
    </ol>
  );
}
