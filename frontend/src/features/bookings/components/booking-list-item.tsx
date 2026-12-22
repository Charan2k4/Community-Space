import Link from "next/link";
import { CalendarDays, ChevronRight, Clock, Users } from "lucide-react";
import { BookingStatusBadge } from "@/components/common/status-badges";
import { SpacePhoto } from "@/features/spaces/components/space-photo";
import { formatDate, formatTimeRange, isPastInTimeZone } from "@/lib/format";
import type { BookingStatus } from "@/types/app";

export interface BookingListItemData {
  id: string;
  href: string;
  spaceName: string;
  cover: string | null;
  bookingDate: string;
  startTime: string;
  endTime: string;
  timezone: string;
  status: BookingStatus;
  attendees: number;
  subtitle?: React.ReactNode;
}

export function BookingListItem({ item }: { item: BookingListItemData }) {
  const expired = item.status === "pending" && isPastInTimeZone(item.bookingDate, item.startTime, item.timezone);
  const past = item.status === "accepted" && isPastInTimeZone(item.bookingDate, item.endTime, item.timezone);
  return (
    <li>
      <Link
        href={item.href}
        className="group flex items-center gap-4 rounded-xl border bg-card p-3 transition-colors hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:p-4"
      >
        <SpacePhoto path={item.cover} alt="" sizes="96px" className="size-16 shrink-0 rounded-lg sm:size-20" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-medium">{item.spaceName}</span>
            <BookingStatusBadge status={item.status} expired={expired} />
            {past && <span className="text-xs text-muted-foreground">Completed</span>}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3.5" aria-hidden="true" /> {formatDate(item.bookingDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-3.5" aria-hidden="true" /> {formatTimeRange(item.startTime, item.endTime)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3.5" aria-hidden="true" /> {item.attendees}
            </span>
          </div>
          {item.subtitle && <div className="truncate text-sm">{item.subtitle}</div>}
        </div>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </li>
  );
}

export function BookingList({ children }: { children: React.ReactNode }) {
  return <ul className="space-y-2.5">{children}</ul>;
}
