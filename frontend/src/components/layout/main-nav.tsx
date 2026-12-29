"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Bell, LayoutDashboard, LogOut, Menu, ShieldCheck, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { signOut } from "@/features/auth/actions";
import { ACTION_LABELS, PAGE_NAMES, ROUTES, ariaCurrent, mainNavSection, type MainNavId } from "@/lib/navigation";
import { ROLE_LABELS } from "@/lib/constants";
import type { AppRole } from "@/types/app";
import { Logo } from "./logo";

export interface NavItem {
  id: MainNavId;
  href: string;
  label: string;
}

export interface HeaderAccount {
  name: string;
  email: string;
  photo: string | null;
  roles: AppRole[];
  isAdmin: boolean;
  isProvider: boolean;
  pendingDecisions: number;
  unread: number;
}

export function MainNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const section = mainNavSection(pathname);
  return (
    <nav aria-label="Main" className="ml-5 hidden h-full items-center gap-6 lg:flex">
      {items.map((item) => {
        const active = section === item.id;
        return (
          <Link
            key={item.label}
            href={item.href}
            aria-current={ariaCurrent(pathname, item.href, active)}
            className={cn(
              "relative inline-flex h-9 items-center rounded-sm text-[0.8125rem] font-medium whitespace-nowrap text-foreground/75 transition-colors hover:text-foreground",
              "outline-none after:absolute after:inset-x-0 after:bottom-0.5 after:h-px after:bg-primary after:opacity-0 after:transition-opacity hover:after:opacity-30 focus-visible:ring-3 focus-visible:ring-ring/50",
              active && "text-primary after:opacity-100 hover:after:opacity-100",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

const sheetLink = "flex items-center gap-3 rounded-md px-3 py-2.5 text-[0.95rem] font-medium hover:bg-muted";

export function MobileNav({ items, account }: { items: NavItem[]; account: HeaderAccount | null }) {
  const pathname = usePathname();
  const section = mainNavSection(pathname);
  // Remember which page the sheet was opened on: it closes by itself after any
  // navigation (a link, or the redirect that follows signing out).
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Open menu">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex w-80 max-w-[85vw] flex-col gap-0 bg-background p-0">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle asChild>
            <div>
              <Logo />
            </div>
          </SheetTitle>
          <SheetDescription className="sr-only">Site navigation and account</SheetDescription>
        </SheetHeader>

        <nav aria-label="Mobile" className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-4">
          {items.map((item) => {
            const active = section === item.id;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={close}
                aria-current={ariaCurrent(pathname, item.href, active)}
                className={cn(sheetLink, active && "bg-secondary text-secondary-foreground")}
              >
                {item.label}
              </Link>
            );
          })}

          <div className="my-3 border-t" />

          {account ? (
            <>
              <div className="px-3 pb-2">
                <p className="truncate text-sm font-semibold">{account.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {account.roles.map((r) => ROLE_LABELS[r]).join(" · ")}
                </p>
              </div>
              {account.isAdmin && (
                <Link href={ROUTES.admin} onClick={close} aria-current={ariaCurrent(pathname, ROUTES.admin, pathname.startsWith(ROUTES.admin))} className={cn(sheetLink, "aria-[current]:bg-secondary aria-[current]:text-secondary-foreground")}>
                  <ShieldCheck className="size-4.5 text-muted-foreground" aria-hidden="true" /> {PAGE_NAMES.admin}
                </Link>
              )}
              <Link href={ROUTES.dashboard} onClick={close} aria-current={ariaCurrent(pathname, ROUTES.dashboard, pathname === ROUTES.dashboard)} className={cn(sheetLink, "aria-[current]:bg-secondary aria-[current]:text-secondary-foreground")}>
                <LayoutDashboard className="size-4.5 text-muted-foreground" aria-hidden="true" /> {PAGE_NAMES.dashboard}
              </Link>
              <Link href={ROUTES.notifications} onClick={close} aria-current={ariaCurrent(pathname, ROUTES.notifications, pathname === ROUTES.notifications)} className={cn(sheetLink, "aria-[current]:bg-secondary aria-[current]:text-secondary-foreground")}>
                <Bell className="size-4.5 text-muted-foreground" aria-hidden="true" /> {PAGE_NAMES.notifications}
                {account.unread > 0 && <span className="ml-auto rounded-full bg-warning-soft px-2 text-xs font-semibold text-warning-foreground">{account.unread}</span>}
              </Link>
              <Link href={ROUTES.profile} onClick={close} aria-current={ariaCurrent(pathname, ROUTES.profile, pathname === ROUTES.profile)} className={cn(sheetLink, "aria-[current]:bg-secondary aria-[current]:text-secondary-foreground")}>
                <UserRound className="size-4.5 text-muted-foreground" aria-hidden="true" /> {PAGE_NAMES.profile}
              </Link>
              {/* A real form post to the signOut Server Action (Supabase auth.signOut). */}
              <form action={signOut}>
                <button type="submit" className={cn(sheetLink, "w-full text-left text-destructive")}>
                  <LogOut className="size-4.5" aria-hidden="true" /> {ACTION_LABELS.signOut}
                </button>
              </form>
            </>
          ) : (
            <div className="grid gap-2 px-3">
              <Button asChild variant="outline" size="lg">
                <Link href={ROUTES.login} onClick={close}>
                  {ACTION_LABELS.signIn}
                </Link>
              </Button>
              <Button asChild size="lg">
                <Link href={ROUTES.register} onClick={close}>
                  {ACTION_LABELS.createAccount}
                </Link>
              </Button>
            </div>
          )}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
