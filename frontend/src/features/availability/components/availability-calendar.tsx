"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { dayState } from "@/lib/schedule";
import type { ScheduleEntry } from "@/types/app";
import { useBookingDate } from "./booking-date-context";
import { CalendarLegend, DaySlotList, StateCalendar } from "./state-calendar";

/** Public calendar of a space: pick a day, see its slots, then request one. No personal details are shown. */
export function AvailabilityCalendar({
  schedule,
  today,
  lastDate,
  cutoffMinutes,
  canRequest,
}: {
  schedule: ScheduleEntry[];
  today: string;
  lastDate: string;
  cutoffMinutes: number;
  canRequest: boolean;
}) {
  const { setDate } = useBookingDate();
  const cutoff = (d: string) => (d === today ? cutoffMinutes : undefined);
  const [selected, setSelected] = useState<string | null>(() => {
    const dates = [...new Set(schedule.map((e) => e.slot_date))].sort();
    return dates.find((d) => ["available", "pending"].includes(dayState(schedule, d, cutoff(d)))) ?? null;
  });
  const state = selected ? dayState(schedule, selected, cutoff(selected)) : null;
  const requestable = state === "available" || state === "pending";

  if (!schedule.some((e) => e.kind === "available")) {
    return (
      <p className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">
        The provider has not opened any dates yet. Save this space or ask a question to find out when it will be free.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-6 rounded-lg border bg-card p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <StateCalendar
          schedule={schedule}
          today={today}
          lastDate={lastDate}
          cutoffMinutes={cutoffMinutes}
          selected={selected}
          onSelect={setSelected}
          selectable={["available", "pending", "booked"]}
          className="w-full bg-transparent p-0 [--cell-size:--spacing(10)] [&_.rdp-months]:w-full"
        />
        <div className="space-y-3" aria-live="polite">
          {selected ? (
            <>
              <h3 className="font-sans text-base font-semibold">{formatDate(selected, "EEEE, d MMMM")}</h3>
              <DaySlotList schedule={schedule} date={selected} notBefore={cutoff(selected)} />
              {state === "pending" && (
                <p className="text-sm text-muted-foreground">
                  Someone has asked for part of this day. Nothing is reserved until the provider accepts, so you can still send a request.
                </p>
              )}
              {requestable && canRequest && (
                <Button asChild className="w-full sm:w-auto">
                  <a href="#request" onClick={() => setDate(selected)}>Request a time on this day</a>
                </Button>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No free days in this period.</p>
          )}
        </div>
      </div>
      <CalendarLegend />
    </div>
  );
}
