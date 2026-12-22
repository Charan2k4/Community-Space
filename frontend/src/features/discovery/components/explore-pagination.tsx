import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { exploreHref, type ExploreFilters } from "../search-params";

export function ExplorePagination({ filters, page, totalPages }: { filters: ExploreFilters; page: number; totalPages: number }) {
  if (totalPages <= 1) return null;
  const pages = pageWindow(page, totalPages);
  const linkClass = "inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 text-sm transition hover:bg-muted";

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link href={exploreHref(filters, { page: page - 1 })} className={linkClass} rel="prev">
          <ChevronLeft className="size-4" /> Previous
        </Link>
      ) : (
        <span className={cn(linkClass, "pointer-events-none opacity-40")}>
          <ChevronLeft className="size-4" /> Previous
        </span>
      )}
      {pages.map((p, i) =>
        p === null ? (
          <span key={`gap-${i}`} className="px-1 text-muted-foreground">…</span>
        ) : (
          <Link
            key={p}
            href={exploreHref(filters, { page: p })}
            aria-current={p === page ? "page" : undefined}
            className={cn(linkClass, p === page && "border-primary bg-primary text-primary-foreground hover:bg-primary")}
          >
            {p}
          </Link>
        ),
      )}
      {page < totalPages ? (
        <Link href={exploreHref(filters, { page: page + 1 })} className={linkClass} rel="next">
          Next <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span className={cn(linkClass, "pointer-events-none opacity-40")}>
          Next <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}

function pageWindow(page: number, total: number): (number | null)[] {
  const set = new Set([1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(null);
    out.push(p);
  });
  return out;
}
