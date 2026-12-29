import Link from "next/link";
import { cn } from "@/lib/utils";

export interface LinkTab {
  href: string;
  label: string;
  count?: number;
  active: boolean;
}

/** URL-driven tabs (each tab is a link, so filters are shareable and work without JS). */
export function LinkTabs({ tabs, label }: { tabs: LinkTab[]; label: string }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max min-w-full gap-5 border-b">
        {tabs.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              scroll={false}
              aria-current={t.active ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex h-10 items-center gap-1.5 border-b text-sm whitespace-nowrap transition-colors",
                t.active ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              {t.count !== undefined && <span className="text-xs tabular-nums text-muted-foreground">{t.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
