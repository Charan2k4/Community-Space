"use client";

import Link from "next/link";
import { useTransition } from "react";
import { Building2, CalendarCheck, Heart, Inbox, LayoutDashboard, LogOut, ShieldCheck, User, Warehouse } from "lucide-react";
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
import { initials } from "@/lib/format";
import { profilePhotoUrl } from "@/lib/supabase/storage";

interface UserMenuProps {
  name: string;
  email: string;
  photo: string | null;
  isAdmin: boolean;
  isProvider: boolean;
  pendingDecisions: number;
}

export function UserMenu({ name, email, photo, isAdmin, isProvider, pendingDecisions }: UserMenuProps) {
  const [pending, startTransition] = useTransition();
  const photoUrl = profilePhotoUrl(photo);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="relative rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        aria-label="Open account menu"
      >
        <Avatar className="size-9 border">
          {photoUrl && <AvatarImage src={photoUrl} alt="" />}
          <AvatarFallback className="bg-accent text-sm font-medium text-accent-foreground">{initials(name)}</AvatarFallback>
        </Avatar>
        {pendingDecisions > 0 && (
          <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-marigold px-1 text-[10px] font-bold text-foreground ring-2 ring-background">
            {pendingDecisions > 9 ? "9+" : pendingDecisions}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <div className="truncate text-sm font-medium">{name}</div>
          <div className="truncate text-xs text-muted-foreground">{email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href="/dashboard"><LayoutDashboard /> Dashboard</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/dashboard/requests"><CalendarCheck /> My requests</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/dashboard/favorites"><Heart /> Favourites</Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        {isProvider && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <Link href="/dashboard/spaces"><Warehouse /> My spaces</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/dashboard/bookings">
                  <Inbox /> Booking requests
                  {pendingDecisions > 0 && (
                    <span className="ml-auto rounded-full bg-marigold-soft px-2 text-xs font-medium text-marigold-foreground">
                      {pendingDecisions}
                    </span>
                  )}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/dashboard/organizations"><Building2 /> Organizations</Link>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/dashboard/profile"><User /> Profile</Link>
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/admin"><ShieldCheck /> Admin</Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={pending}
          onSelect={(event) => {
            event.preventDefault();
            startTransition(() => signOut());
          }}
        >
          <LogOut /> {pending ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
