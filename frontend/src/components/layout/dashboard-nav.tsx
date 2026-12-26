"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck,
  Bell,
  Building2,
  CalendarCheck,
  ChartColumn,
  Flag,
  Heart,
  Inbox,
  LayoutDashboard,
  LogOut,
  MessageCircleQuestion,
  Plus,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { signOut } from "@/features/auth/actions";
import { ACTION_LABELS, activeNavHref, ariaCurrent } from "@/lib/navigation";

const ICONS = {
  overview: LayoutDashboard,
  requests: CalendarCheck,
  favorites: Heart,
  spaces: Warehouse,
  listSpace: Plus,
  bookings: Inbox,
  organizations: Building2,
  profile: UserRound,
  admin: ShieldCheck,
  notifications: Bell,
  enquiries: MessageCircleQuestion,
  reports: Flag,
  users: Users,
  analytics: ChartColumn,
  settings: SlidersHorizontal,
  audit: ScrollText,
  verifications: BadgeCheck,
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

export function DashboardNav({ groups, label = "Dashboard" }: { groups: DashboardNavGroup[]; label?: string }) {
  const pathname = usePathname();
  const all = groups.flatMap((g) => g.items);
  const current = activeNavHref(pathname, all);

  return (
    <>
      {/* Mobile: horizontal scroller */}
      <nav aria-label={label} className="-mx-4 mb-6 overflow-x-auto px-4 pb-1 lg:hidden">
        <ul className="flex w-max gap-1.5">
          {all.map((item) => {
            const Icon = ICONS[item.icon];
            const active = item.href === current;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={ariaCurrent(pathname, item.href, active)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors",
                    active ? "border-primary bg-primary text-primary-foreground" : "border-foreground/15 bg-card hover:bg-muted",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {item.label}
                  {item.badge ? <CountBadge value={item.badge} inverted={active} /> : null}
                </Link>
              </li>
            );
          })}
          <li>
            <form action={signOut}>
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-foreground/15 bg-card px-3.5 text-sm whitespace-nowrap text-destructive transition-colors hover:bg-destructive/10"
              >
                <LogOut className="size-4" aria-hidden="true" /> {ACTION_LABELS.signOut}
              </button>
            </form>
          </li>
        </ul>
      </nav>

      {/* Desktop: sidebar */}
      <nav aria-label={label} className="sticky top-24 hidden space-y-7 lg:block">
        {groups.map((group, i) => (
          <div key={group.label ?? i}>
            {group.label && <p className="eyebrow mb-2 px-3 text-muted-foreground">{group.label}</p>}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = ICONS[item.icon];
                const active = item.href === current;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={ariaCurrent(pathname, item.href, active)}
                      className={cn(
                        "relative flex h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors",
                        active
                          ? "bg-secondary font-semibold text-secondary-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
                          : "text-foreground/80 hover:bg-muted hover:text-foreground",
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
        <form action={signOut} className="border-t pt-4">
          <button
            type="submit"
            className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-sm text-foreground/80 transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="size-4.5" aria-hidden="true" /> {ACTION_LABELS.signOut}
          </button>
        </form>
      </nav>
    </>
  );
}

function CountBadge({ value, inverted }: { value: number; inverted?: boolean }) {
  return (
    <span
      className={cn(
        "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs font-semibold tabular-nums",
        inverted ? "bg-primary-foreground text-primary" : "bg-warning-soft text-warning-foreground",
      )}
      aria-label={`${value} waiting`}
    >
      {value > 99 ? "99+" : value}
    </span>
  );
}
