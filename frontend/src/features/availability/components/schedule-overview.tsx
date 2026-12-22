import { CalendarX } from "lucide-react";
import { formatDate, formatTimeRange } from "@/lib/format";
import { freeWindowsForDate, minutesToTime } from "@/lib/schedule";
import type { ScheduleEntry } from "@/types/app";

/** Read-only list of upcoming dates with their free time windows. */
export function ScheduleOverview({ entries, limit = 10, timezoneLabel }: { entries: ScheduleEntry[]; limit?: number; timezoneLabel: string }) {
  const dates = [...new Set(entries.filter((e) => e.kind === "available").map((e) => e.slot_date))].sort().slice(0, limit);

  if (dates.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
        <CalendarX className="size-5 shrink-0" aria-hidden="true" />
        No upcoming availability has been published yet. Check back soon or save this space to your favourites.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <ul className="divide-y rounded-xl border">
        {dates.map((date) => {
          const free = freeWindowsForDate(entries, date);
          const booked = entries.filter((e) => e.slot_date === date && e.kind === "booked");
          return (
            <li key={date} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm font-medium">{formatDate(date)}</span>
              <span className="flex flex-wrap gap-1.5">
                {free.length === 0 ? (
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">Fully booked</span>
                ) : (
                  free.map((w) => (
                    <span key={w.start} className="rounded-md bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
                      {formatTimeRange(minutesToTime(w.start), minutesToTime(w.end))}
                    </span>
                  ))
                )}
                {booked.length > 0 && free.length > 0 && (
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    {booked.length} booked
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">Times shown in the space&apos;s local time ({timezoneLabel}).</p>
    </div>
  );
}
