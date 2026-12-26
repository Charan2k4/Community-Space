"use client";

import Link from "next/link";
import { useTransition } from "react";
import {
  Building2,
  CalendarCheck,
  ChevronDown,
  Heart,
  Inbox,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  ShieldCheck,
  UserRound,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import { signOut } from "@/features/auth/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RoleBadges } from "@/components/common/role-badges";
import { initials } from "@/lib/format";
import { ACTION_LABELS, PAGE_NAMES, ROUTES } from "@/lib/navigation";
import { profilePhotoUrl } from "@/lib/supabase/storage";
import type { HeaderAccount } from "./main-nav";

export function UserMenu({ name, email, photo, roles, isAdmin, isProvider, pendingDecisions }: HeaderAccount) {
  const [pending, startTransition] = useTransition();
  const photoUrl = profilePhotoUrl(photo);
  const firstName = name.includes("@") ? name.split("@")[0] : name.split(" ")[0];

  function handleSignOut(event: Event) {
    // Keep the menu open to show progress; the Server Action signs out with
    // Supabase, clears the auth cookies and redirects to the homepage.
    event.preventDefault();
    startTransition(async () => {
      try {
        await signOut();
      } catch (error) {
        // The redirect to the homepage arrives as a rejected promise carrying a
        // Next.js `digest`; rethrow it so the router performs the navigation.
        if (error && typeof error === "object" && "digest" in error) throw error;
        toast.error("Could not sign out. Check your connection and try again.");
      }
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="group relative flex h-10 items-center gap-2 rounded-full border border-foreground/15 bg-card py-1 pr-2.5 pl-1 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:bg-muted"
        aria-label={`Open account menu for ${name}`}
      >
        <Avatar className="size-8">
          {photoUrl && <AvatarImage src={photoUrl} alt="" />}
          <AvatarFallback className="bg-secondary text-xs font-semibold text-secondary-foreground">{initials(name)}</AvatarFallback>
        </Avatar>
        <span className="hidden max-w-32 truncate sm:inline">{firstName}</span>
        <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
        {pendingDecisions > 0 && (
          <span className="absolute -top-1 left-6 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-warning px-1 text-[10px] font-bold text-foreground ring-2 ring-background">
            {pendingDecisions > 9 ? "9+" : pendingDecisions}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-72">
        <DropdownMenuLabel className="space-y-2 py-2 font-normal">
          <div>
            <div className="truncate text-sm font-semibold text-foreground">{name}</div>
            <div className="truncate text-xs text-muted-foreground">{email}</div>
          </div>
          <RoleBadges roles={roles} size="sm" />
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href={ROUTES.dashboard}><LayoutDashboard /> {PAGE_NAMES.dashboard}</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={ROUTES.myRequests}><CalendarCheck /> {PAGE_NAMES.myRequests}</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={ROUTES.favourites}><Heart /> {PAGE_NAMES.favourites}</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={ROUTES.enquiries}><MessageSquare /> {PAGE_NAMES.enquiries}</Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {isProvider ? (
          <DropdownMenuGroup>
            <DropdownMenuItem asChild>
              <Link href={ROUTES.mySpaces}><Warehouse /> {PAGE_NAMES.mySpaces}</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={ROUTES.bookingRequests}>
                <Inbox /> {PAGE_NAMES.bookingRequests}
                {pendingDecisions > 0 && (
                  <span className="ml-auto rounded-full bg-warning-soft px-2 text-xs font-semibold text-warning-foreground">
                    {pendingDecisions}
                  </span>
                )}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={ROUTES.organisations}><Building2 /> {PAGE_NAMES.organisations}</Link>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        ) : (
          <DropdownMenuGroup>
            <DropdownMenuItem asChild>
              <Link href={ROUTES.newSpace}><Plus /> {PAGE_NAMES.listSpace}</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={ROUTES.newOrganisation}><Building2 /> {PAGE_NAMES.registerOrganisation}</Link>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={ROUTES.profile}><UserRound /> {PAGE_NAMES.profile}</Link>
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link href={ROUTES.admin}><ShieldCheck /> {PAGE_NAMES.admin}</Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={pending} onSelect={handleSignOut}>
          <LogOut /> {pending ? "Signing out…" : ACTION_LABELS.signOut}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
