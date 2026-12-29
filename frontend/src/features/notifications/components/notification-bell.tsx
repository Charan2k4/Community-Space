"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Unread count in the header. The number always comes from the database; a
 * Realtime message only asks the page to fetch it again. If Realtime is not
 * available, the count refreshes on the next navigation.
 */
export function NotificationBell({ userId, unread }: { userId: string; unread: number }) {
  const router = useRouter();
  const active = usePathname() === ROUTES.notifications;

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (cancelled || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      if (cancelled) return;
      channel = supabase
        .channel(`notifications:${userId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
          () => router.refresh(),
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [router, userId]);

  return (
    <Link
      href={ROUTES.notifications}
      aria-current={active ? "page" : undefined}
      aria-label={unread > 0 ? `${PAGE_NAMES.notifications}, ${unread} unread` : PAGE_NAMES.notifications}
      className={cn(
        "relative grid size-9 place-items-center rounded-full transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        active && "bg-secondary text-secondary-foreground",
      )}
    >
      <Bell className="size-4.5" aria-hidden="true" />
      {unread > 0 && (
        <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-background">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}
