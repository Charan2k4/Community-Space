"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  CalendarCheck,
  Heart,
  Inbox,
  LayoutDashboard,
  ShieldCheck,
  User,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = {
  overview: LayoutDashboard,
  requests: CalendarCheck,
  favorites: Heart,
  spaces: Warehouse,
  bookings: Inbox,
  organizations: Building2,
  profile: User,
  admin: ShieldCheck,
} satisfies Record<string, LucideIcon>;

export interface DashboardNavItem {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  badge?: number;
  exact?: boolean;
}
export interface DashboardNavGroup {
  label?: string;
  items: DashboardNavItem[];
}

function isActive(pathname: string, item: DashboardNavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function DashboardNav({ groups }: { groups: DashboardNavGroup[] }) {
  const pathname = usePathname();
  const all = groups.flatMap((g) => g.items);

  return (
    <>
      {/* Mobile: horizontal scroller */}
      <nav aria-label="Dashboard" className="-mx-4 mb-6 overflow-x-auto px-4 lg:hidden">
        <ul className="flex w-max gap-1.5">
          {all.map((item) => {
            const Icon = ICONS[item.icon];
            const active = isActive(pathname, item);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm whitespace-nowrap transition-colors",
                    active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {item.label}
                  {item.badge ? <CountBadge value={item.badge} inverted={active} /> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Desktop: sidebar */}
      <nav aria-label="Dashboard" className="sticky top-24 hidden space-y-6 lg:block">
        {groups.map((group, i) => (
          <div key={group.label ?? i}>
            {group.label && (
              <p className="mb-2 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{group.label}</p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = ICONS[item.icon];
                const active = isActive(pathname, item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
                        active ? "bg-accent font-medium text-accent-foreground" : "text-foreground/80 hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4.5" aria-hidden="true" />
                      <span className="flex-1">{item.label}</span>
                      {item.badge ? <CountBadge value={item.badge} /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}

function CountBadge({ value, inverted }: { value: number; inverted?: boolean }) {
  return (
    <span
      className={cn(
        "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs font-semibold tabular-nums",
        inverted ? "bg-primary-foreground text-primary" : "bg-marigold text-marigold-foreground",
      )}
      aria-label={`${value} pending`}
    >
      {value > 99 ? "99+" : value}
    </span>
  );
}
