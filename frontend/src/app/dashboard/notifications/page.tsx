import type { Metadata } from "next";
import { Bell, Check, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageHeader } from "@/components/common/page-header";
import { SimplePagination, pageFrom } from "@/components/common/simple-pagination";
import { markAllNotificationsRead, markNotificationRead, openNotification } from "@/features/notifications/actions";
import { NOTIFICATIONS_PAGE_SIZE, getNotifications, getUnreadCount } from "@/features/notifications/queries";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: PAGE_NAMES.notifications };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(ROUTES.notifications);
  const sp = await searchParams;
  const unreadOnly = sp.view === "unread";
  const page = pageFrom(sp.page);
  const [{ items, total }, unread] = await Promise.all([getNotifications({ page, unreadOnly }), getUnreadCount()]);

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={PAGE_NAMES.notifications}
        description="Updates about your bookings, listings and requests. Only you can see these."
        actions={
          unread > 0 && (
            <form action={markAllNotificationsRead}>
              <Button type="submit" variant="outline">
                <CheckCheck aria-hidden="true" /> Mark all as read
              </Button>
            </form>
          )
        }
      />
      <LinkTabs
        label="Filter notifications"
        tabs={[
          { href: ROUTES.notifications, label: "All", active: !unreadOnly },
          { href: `${ROUTES.notifications}?view=unread`, label: "Unread", count: unread, active: unreadOnly },
        ]}
      />
      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? "Nothing unread" : "No notifications yet"}
          description={unreadOnly ? "You have read everything." : "You'll hear about booking decisions, replies and reviews here."}
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card">
          {items.map((n) => (
            <li key={n.id} className={cn("flex items-start gap-2 pr-2", !n.read_at && "bg-secondary/50")}>
              <form action={openNotification} className="min-w-0 flex-1">
                <input type="hidden" name="id" value={n.id} />
                <button type="submit" className="flex w-full gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset">
                  <span aria-hidden="true" className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-primary")} />
                  <span className="min-w-0">
                    <span className={cn("block text-sm", !n.read_at && "font-semibold")}>
                      {n.title}
                      {!n.read_at && <span className="sr-only"> (unread)</span>}
                    </span>
                    <span className="block text-sm break-words text-foreground/80">{n.message}</span>
                    <time dateTime={n.created_at} className="mt-1 block text-xs text-muted-foreground">
                      {formatDateTime(n.created_at)}
                    </time>
                  </span>
                </button>
              </form>
              {!n.read_at && (
                <form action={markNotificationRead} className="pt-3">
                  <input type="hidden" name="id" value={n.id} />
                  <Button type="submit" size="icon-sm" variant="ghost" aria-label={`Mark “${n.title}” as read`}>
                    <Check />
                  </Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      <SimplePagination
        page={page}
        total={total}
        pageSize={NOTIFICATIONS_PAGE_SIZE}
        href={(p) => `${ROUTES.notifications}?${new URLSearchParams({ ...(unreadOnly ? { view: "unread" } : {}), page: String(p) })}`}
      />
    </div>
  );
}
