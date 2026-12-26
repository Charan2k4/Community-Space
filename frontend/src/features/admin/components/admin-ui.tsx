import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-controls";
import { cn } from "@/lib/utils";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** One query-string value, or "". */
export const param = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 100) ?? "";
/** The value when it is one of the allowed options, else the fallback. */
export const oneOf = <T extends string, F>(v: string, allowed: readonly T[], fallback: F): T | F =>
  (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

/** `path?a=b` without empty values. */
export function adminHref(path: string, params: Record<string, string | number | null | undefined>): string {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== "" && !(k === "page" && Number(v) <= 1)) query.set(k, String(v));
  const qs = query.toString();
  return qs ? `${path}?${qs}` : path;
}

export interface FilterSelect {
  name: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
}

/** Plain GET form: works without JavaScript and keeps filters in the address. */
export function AdminFilters({
  action,
  search,
  selects = [],
}: {
  action: string;
  search?: { label: string; value: string };
  selects?: FilterSelect[];
}) {
  return (
    <form action={action} method="get" className="flex flex-wrap items-end gap-3">
      {search && (
        <label className="min-w-52 flex-1 space-y-1 text-sm font-medium">
          <span>{search.label}</span>
          <Input type="search" name="q" defaultValue={search.value} className="h-10 bg-card" />
        </label>
      )}
      {selects.map((s) => (
        <label key={s.name} className="space-y-1 text-sm font-medium">
          <span>{s.label}</span>
          <NativeSelect key={s.value} name={s.name} defaultValue={s.value} className="min-w-44 font-normal">
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </NativeSelect>
        </label>
      ))}
      <Button type="submit" variant="outline" className="h-10">
        <Search aria-hidden="true" /> Apply
      </Button>
    </form>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" aria-hidden="true" /> {children}
    </Link>
  );
}

export function Section({ title, description, children, className }: { title: string; description?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-3", className)}>
      <div>
        <h2 className="text-2xl">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** Label and value rows. Rows without a value are left out. */
export function Facts({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y rounded-lg border bg-card px-4">
      {items
        .filter(([, v]) => v !== null && v !== undefined && v !== "" && v !== false)
        .map(([label, value]) => (
          <div key={label} className="grid gap-x-4 gap-y-0.5 py-2.5 text-sm sm:grid-cols-[11rem_minmax(0,1fr)]">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words whitespace-pre-line">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

/** A list of linked rows: title, supporting line and a badge on the right. */
export function RowList({ rows, empty }: { rows: { key: string; href: string; title: React.ReactNode; meta?: React.ReactNode; badge?: React.ReactNode }[]; empty: string }) {
  if (rows.length === 0) return <p className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y rounded-lg border bg-card">
      {rows.map((r) => (
        <li key={r.key} className="relative flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 transition-colors hover:bg-muted/50">
          <div className="min-w-0 flex-1 basis-60">
            <Link href={r.href} className="font-medium underline-offset-4 after:absolute after:inset-0 hover:underline">{r.title}</Link>
            {r.meta && <div className="text-sm break-words text-muted-foreground">{r.meta}</div>}
          </div>
          {r.badge && <div className="flex flex-wrap gap-1.5">{r.badge}</div>}
        </li>
      ))}
    </ul>
  );
}
