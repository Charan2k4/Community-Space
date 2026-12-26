/**
 * Small single-colour bar charts drawn with HTML. One series each, so no
 * legend; every value is also in the table on the same page.
 */

/** Horizontal bars, largest first, with the value at the end of each bar. */
export function CategoryBars({ rows, empty }: { rows: { label: string; value: number }[]; empty: string }) {
  const shown = rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
  if (shown.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  const max = shown[0].value;
  return (
    <ul className="space-y-2.5">
      {shown.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(7rem,11rem)_minmax(0,1fr)] items-center gap-3 text-sm">
          <span className="truncate" title={r.label}>{r.label}</span>
          <span className="flex items-center gap-2 pr-10">
            <span aria-hidden="true" className="h-4 min-w-1 rounded-r-[4px] bg-chart-1" style={{ width: `${(r.value / max) * 100}%` }} />
            <span className="font-medium tabular-nums">{r.value}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Columns per month. The latest month is labelled; each column names its value on hover and focus. */
export function MonthColumns({ title, points }: { title: string; points: { month: string; label: string; value: number }[] }) {
  const max = Math.max(...points.map((p) => p.value), 1);
  const total = points.reduce((sum, p) => sum + p.value, 0);
  return (
    <figure className="rounded-lg border bg-card p-4">
      <figcaption className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{title}</span>
        <span className="text-muted-foreground tabular-nums">{total} in total</span>
      </figcaption>
      <div className="mt-4 flex h-32 items-stretch border-b border-foreground/20" role="list" aria-label={`${title} per month`}>
        {points.map((p) => (
          <div key={p.month} role="listitem" tabIndex={0} aria-label={`${p.label}: ${p.value}`} className="group relative flex flex-1 items-end justify-center outline-none">
            <span className="w-full max-w-6 rounded-t-[4px] bg-chart-1 transition-opacity group-hover:opacity-80 group-focus-visible:ring-2 group-focus-visible:ring-ring" style={{ height: `${(p.value / max) * 85}%` }} />
            <span aria-hidden="true" className="pointer-events-none absolute -top-2 z-10 hidden rounded-md bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background group-hover:block group-focus-visible:block">
              {p.label}: {p.value}
            </span>
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-1.5 flex text-xs text-muted-foreground">
        {points.map((p, i) => (
          <span key={p.month} className="flex-1 text-center">{points.length <= 6 || i % 2 === 1 ? p.label.split(" ")[0] : ""}</span>
        ))}
      </div>
    </figure>
  );
}
