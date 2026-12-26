"use client";

import { useMemo } from "react";
import { format, parseISO } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { formatDate, formatTimeRange } from "@/lib/format";
import { dayState, daySlots, minutesToTime, type DayState } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import type { ScheduleEntry } from "@/types/app";

export const DAY_STATE_LABELS: Record<DayState, string> = {
  available: "Available",
  pending: "Pending request",
  booked: "Booked",
  unavailable: "Unavailable",
};

/** Each state differs in more than colour: a dot for pending, a strike for booked, no fill for unavailable. */
const DAY_CLASSES: Record<DayState, string> = {
  available: "[&>button]:bg-success-soft [&>button]:font-semibold [&>button]:text-success",
  pending:
    "[&>button]:bg-warning-soft [&>button]:font-semibold [&>button]:text-warning-foreground [&>button]:after:absolute [&>button]:after:bottom-1 [&>button]:after:size-1 [&>button]:after:rounded-full [&>button]:after:bg-current",
  booked: "[&>button]:bg-foreground/10 [&>button]:text-foreground/70 [&>button]:line-through",
  unavailable: "[&>button]:text-muted-foreground",
};
const SELECTED = "[&>button]:!bg-primary [&>button]:!text-primary-foreground";

/** Bounded width, a small gap between filled days, and full-strength text on days that cannot be chosen. */
const BASE =
  "w-full max-w-96 bg-transparent p-0 [--cell-size:--spacing(10)] [&_.rdp-months]:w-full [&_.rdp-week]:mt-0 [&_td]:bg-transparent [&_td]:p-0.5 [&_td]:opacity-100 [&_td>button]:min-w-0 [&_td>button]:rounded-md [&_td>button]:disabled:opacity-100";

const SWATCH: Record<DayState, string> = {
  available: "bg-success-soft ring-success/40",
  pending: "bg-warning-soft ring-warning/60",
  booked: "bg-foreground/10 ring-foreground/30",
  unavailable: "bg-card ring-foreground/15",
};

const key = (d: Date) => format(d, "yyyy-MM-dd");

export function StateCalendar({
  schedule,
  today,
  lastDate,
  cutoffMinutes,
  selected,
  onSelect,
  selectable,
  className,
}: {
  schedule: ScheduleEntry[];
  /** Today in the space's time zone. */
  today: string;
  /** Last date covered by `schedule`. */
  lastDate: string;
  /** Minutes since midnight today before which nothing can be requested. */
  cutoffMinutes?: number;
  selected: string | null;
  onSelect: (date: string) => void;
  selectable: readonly DayState[];
  className?: string;
}) {
  // Every date that is not listed here is unavailable.
  const states = useMemo(() => {
    const map = new Map<string, DayState>();
    for (const date of new Set(schedule.map((e) => e.slot_date))) {
      map.set(date, date < today ? "unavailable" : dayState(schedule, date, date === today ? cutoffMinutes : undefined));
    }
    return map;
  }, [schedule, today, cutoffMinutes]);
  const stateOf = (d: Date): DayState => states.get(key(d)) ?? "unavailable";
  const firstOpen = [...states.entries()].filter(([, s]) => s === "available" || s === "pending").map(([d]) => d).sort()[0];

  return (
    <Calendar
      mode="single"
      className={cn(BASE, className)}
      selected={selected ? parseISO(selected) : undefined}
      onSelect={(d) => d && onSelect(key(d))}
      defaultMonth={parseISO(selected ?? firstOpen ?? today)}
      startMonth={parseISO(today)}
      endMonth={parseISO(lastDate)}
      showOutsideDays={false}
      disabled={(d) => key(d) < today || !selectable.includes(stateOf(d))}
      modifiers={{
        available: (d) => stateOf(d) === "available",
        pending: (d) => stateOf(d) === "pending",
        booked: (d) => stateOf(d) === "booked",
        unavailable: (d) => stateOf(d) === "unavailable",
      }}
      modifiersClassNames={{ ...DAY_CLASSES, selected: SELECTED }}
      labels={{ labelDayButton: (d) => `${format(d, "EEEE, d MMMM yyyy")}, ${DAY_STATE_LABELS[stateOf(d)].toLowerCase()}` }}
    />
  );
}

export function CalendarLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs" aria-label="Calendar key">
      {(Object.keys(DAY_STATE_LABELS) as DayState[]).map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={cn("size-3.5 rounded-sm ring-1 ring-inset", SWATCH[s])} />
          {DAY_STATE_LABELS[s]}
        </li>
      ))}
    </ul>
  );
}

/** The slots of one day, each with its state in words. */
export function DaySlotList({ schedule, date, notBefore }: { schedule: ScheduleEntry[]; date: string; notBefore?: number }) {
  const slots = daySlots(schedule, date, notBefore);
  if (slots.length === 0) return <p className="text-sm text-muted-foreground">The provider has not opened any times on this day.</p>;
  return (
    <ul className="divide-y rounded-lg border bg-card" aria-label={`Time slots on ${formatDate(date)}`}>
      {slots.map((s) => (
        <li key={`${s.state}-${s.start}`} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
          <span className={cn("tabular-nums", s.state === "booked" && "text-muted-foreground line-through", s.state === "unavailable" && "text-muted-foreground")}>
            {formatTimeRange(minutesToTime(s.start), minutesToTime(s.end))}
          </span>
          <span className="flex items-center gap-1.5 text-xs font-medium">
            <span aria-hidden="true" className={cn("size-3 rounded-sm ring-1 ring-inset", SWATCH[s.state])} />
            {DAY_STATE_LABELS[s.state]}
          </span>
        </li>
      ))}
    </ul>
  );
}
