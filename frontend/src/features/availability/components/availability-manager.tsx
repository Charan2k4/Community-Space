"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, CalendarPlus, CheckCircle2, Clock3, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NativeSwitch } from "@/components/ui/native-controls";
import { FormAlert } from "@/components/common/form-alert";
import { ConfirmAction } from "@/components/common/confirm-action";
import { cn } from "@/lib/utils";
import { PURPOSE_LABELS } from "@/lib/constants";
import { addDaysToDate, formatDate, formatTime, formatTimeRange } from "@/lib/format";
import { minutesToTime } from "@/lib/schedule";
import type { ScheduleEntry, SpacePurpose } from "@/types/app";
import { CalendarLegend, StateCalendar } from "./state-calendar";
import {
  addAvailabilitySlots,
  addBlockedPeriod,
  deleteAvailabilitySlot,
  deleteBlockedPeriod,
  setSlotAvailable,
  updateSlotTimes,
} from "../actions";
import { MAX_SLOT_RANGE_DAYS } from "../schemas";

interface Slot {
  id: string;
  available_date: string;
  start_time: string;
  end_time: string;
  is_available: boolean;
}
interface Block {
  id: string;
  unavailable_date: string;
  start_time: string | null;
  end_time: string | null;
  reason: string | null;
}
interface AcceptedBooking {
  id: string;
  status: "accepted" | "pending" | "rejected" | "cancelled";
  booking_date: string;
  start_time: string;
  end_time: string;
  expected_attendees: number;
  purpose: SpacePurpose;
  requester: { full_name: string } | null;
}

const WEEKDAYS = [
  { value: 1, short: "Mon" },
  { value: 2, short: "Tue" },
  { value: 3, short: "Wed" },
  { value: 4, short: "Thu" },
  { value: 5, short: "Fri" },
  { value: 6, short: "Sat" },
  { value: 0, short: "Sun" },
];
const TIMES = Array.from({ length: 49 }, (_, i) => minutesToTime(i * 30)); // 00:00 … 24:00
const PRESETS = [
  { label: "Weekdays, 9 AM–5 PM", weekdays: [1, 2, 3, 4, 5], ranges: [{ start: "09:00", end: "17:00" }] },
  { label: "Weekends, 10 AM–6 PM", weekdays: [0, 6], ranges: [{ start: "10:00", end: "18:00" }] },
  { label: "Evenings, 6–9 PM", weekdays: [1, 2, 3, 4, 5], ranges: [{ start: "18:00", end: "21:00" }] },
  { label: "Morning + afternoon", weekdays: [1, 2, 3, 4, 5, 6], ranges: [{ start: "09:00", end: "12:00" }, { start: "14:00", end: "18:00" }] },
];

const hhmm = (t: string) => t.slice(0, 5);

export function AvailabilityManager({
  spaceId,
  today,
  lastDate,
  schedule,
  timezoneLabel,
  slots,
  blocks,
  bookings,
}: {
  spaceId: string;
  today: string;
  lastDate: string;
  schedule: ScheduleEntry[];
  timezoneLabel: string;
  slots: Slot[];
  blocks: Block[];
  bookings: AcceptedBooking[];
}) {
  const days = useMemo(() => {
    const map = new Map<string, { slots: Slot[]; blocks: Block[]; bookings: AcceptedBooking[] }>();
    const day = (d: string) => {
      if (!map.has(d)) map.set(d, { slots: [], blocks: [], bookings: [] });
      return map.get(d)!;
    };
    slots.forEach((s) => day(s.available_date).slots.push(s));
    blocks.forEach((b) => day(b.unavailable_date).blocks.push(b));
    bookings.forEach((b) => day(b.booking_date).bookings.push(b));
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [slots, blocks, bookings]);
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<string | null>(today);
  const selectedDay = days.find(([d]) => d === selected)?.[1];
  const visibleDays = showAll ? days : days.slice(0, 14);

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        All times are local to the space ({timezoneLabel}). People can only request times inside open slots that aren&apos;t blocked or already booked.
      </p>
      <section aria-label="Calendar" className="space-y-4">
        <div className="grid gap-6 rounded-lg border bg-card p-4 sm:p-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
          <StateCalendar
            schedule={schedule}
            today={today}
            lastDate={lastDate}
            selected={selected}
            onSelect={setSelected}
            selectable={["available", "pending", "booked", "unavailable"]}
            className="w-full bg-transparent p-0 [--cell-size:--spacing(10)] [&_.rdp-months]:w-full"
          />
          <div className="min-w-0">
            {selected && selectedDay ? (
              <ul className="-m-4"><DayRow key={selected} date={selected} day={selectedDay} /></ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                {selected ? `${formatDate(selected)}: no open times. Add some below.` : "Choose a day to see its details."}
              </p>
            )}
          </div>
        </div>
        <CalendarLegend />
      </section>
      <div className="grid gap-6 xl:grid-cols-2">
        <AddSlotsCard spaceId={spaceId} today={today} />
        <BlockTimeCard spaceId={spaceId} today={today} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-sans text-base">Upcoming schedule</CardTitle>
          <CardDescription>Switch a slot off to pause it without deleting it. Slots with accepted bookings are protected.</CardDescription>
        </CardHeader>
        <CardContent>
          {days.length === 0 ? (
            <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              No upcoming availability yet. Add your first slots above.
            </div>
          ) : (
            <div className="space-y-4">
              <ul className="divide-y rounded-xl border">
                {visibleDays.map(([date, d]) => (
                  <DayRow key={date} date={date} day={d} />
                ))}
              </ul>
              {days.length > 14 && (
                <Button variant="outline" size="sm" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? "Show fewer days" : `Show all ${days.length} days`}
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function DayRow({ date, day }: { date: string; day: { slots: Slot[]; blocks: Block[]; bookings: AcceptedBooking[] } }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<string | null>(null);

  function toggle(slot: Slot, value: boolean) {
    startTransition(async () => {
      const r = await setSlotAvailable(slot.id, value);
      if (r.ok) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.error);
    });
  }

  return (
    <li className="grid gap-3 p-4 sm:grid-cols-[160px_minmax(0,1fr)]">
      <div className="font-medium">{formatDate(date, "EEE, d MMM")}</div>
      <div className="space-y-2">
        {day.slots.map((s) => {
          const hasBooking = day.bookings.some((b) => b.status === "accepted" && b.start_time < s.end_time && b.end_time > s.start_time);
          return (
            <div key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <NativeSwitch
                checked={s.is_available}
                onChange={(ev) => toggle(s, ev.currentTarget.checked)}
                disabled={pending}
                aria-label={`${formatTimeRange(s.start_time, s.end_time)} open for requests`}
              />
              <span className={cn("text-sm tabular-nums", !s.is_available && "text-muted-foreground line-through")}>
                {formatTimeRange(s.start_time, s.end_time)}
              </span>
              {!s.is_available && <Badge variant="secondary">Paused</Badge>}
              {hasBooking && <Badge className="bg-success-soft text-success">Has booking</Badge>}
              <Button
                size="icon-sm"
                variant="ghost"
                className="ml-auto text-muted-foreground"
                aria-expanded={editing === s.id}
                aria-label={`Change hours of ${formatTimeRange(s.start_time, s.end_time)}`}
                onClick={() => setEditing((id) => (id === s.id ? null : s.id))}
              >
                <Pencil />
              </Button>
              <ConfirmAction
                trigger={
                  <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label="Delete slot">
                    <Trash2 />
                  </Button>
                }
                title="Delete this slot?"
                description={`${formatDate(date)} · ${formatTimeRange(s.start_time, s.end_time)}. Slots that contain accepted bookings can't be deleted.`}
                confirmLabel="Delete"
                destructive
                action={() => deleteAvailabilitySlot(s.id)}
                onSuccess={() => router.refresh()}
              />
              {editing === s.id && <SlotTimesEditor slot={s} onDone={() => setEditing(null)} />}
            </div>
          );
        })}
        {day.blocks.map((b) => (
          <div key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <Ban className="size-4 text-destructive" aria-hidden="true" />
            <span>
              Blocked {b.start_time && b.end_time ? formatTimeRange(b.start_time, b.end_time) : "all day"}
              {b.reason && <span className="text-muted-foreground"> · {b.reason}</span>}
            </span>
            <ConfirmAction
              trigger={
                <Button size="icon-sm" variant="ghost" className="ml-auto text-muted-foreground hover:text-destructive" aria-label="Remove block">
                  <X />
                </Button>
              }
              title="Remove this block?"
              description="The time will become requestable again (if it's inside an open slot)."
              confirmLabel="Remove"
              action={() => deleteBlockedPeriod(b.id)}
              onSuccess={() => router.refresh()}
            />
          </div>
        ))}
        {day.bookings.map((b) => (
          <a key={b.id} href={`/dashboard/bookings/${b.id}`} className="flex items-center gap-2 text-sm hover:underline">
            {b.status === "accepted" ? (
              <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="Booked" />
            ) : (
              <Clock3 className="size-4 shrink-0 text-warning-foreground" aria-label="Pending request" />
            )}
            <span className="tabular-nums">{formatTimeRange(b.start_time, b.end_time)}</span>
            <span className="truncate text-muted-foreground">
              {b.requester?.full_name ?? "Booking"} · {PURPOSE_LABELS[b.purpose]} · {b.expected_attendees} people
            </span>
          </a>
        ))}
        {day.slots.length === 0 && day.blocks.length === 0 && day.bookings.length > 0 && (
          <p className="text-xs text-muted-foreground">No open slots left on this day.</p>
        )}
      </div>
    </li>
  );
}

function SlotTimesEditor({ slot, onDone }: { slot: Slot; onDone: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [start, setStart] = useState(hhmm(slot.start_time));
  const [end, setEnd] = useState(hhmm(slot.end_time));
  return (
    <div className="grid w-full grid-cols-[1fr_auto_1fr_auto] items-center gap-2 pt-1">
      <TimeSelect id={`edit-${slot.id}-start`} label="New start" value={start} onChange={setStart} to={47} />
      <span className="text-sm text-muted-foreground">to</span>
      <TimeSelect id={`edit-${slot.id}-end`} label="New end" value={end} onChange={setEnd} from={1} />
      <Button
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await updateSlotTimes({ slotId: slot.id, start, end });
            if (!r.ok) return void toast.error(r.error);
            toast.success(r.message);
            onDone();
            router.refresh();
          })
        }
      >
        {pending && <Loader2 className="animate-spin" />} Save
      </Button>
    </div>
  );
}

function TimeSelect({ id, value, onChange, label, from = 0, to = 48 }: { id: string; value: string; onChange: (v: string) => void; label: string; from?: number; to?: number }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="h-9 w-full" aria-label={label}>
        <SelectValue placeholder="--:--" />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {TIMES.slice(from, to + 1).map((t) => (
          <SelectItem key={t} value={t}>{formatTime(t)}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function AddSlotsCard({ spaceId, today }: { spaceId: string; today: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(addDaysToDate(today, 27));
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [ranges, setRanges] = useState([{ start: "09:00", end: "17:00" }]);
  const maxDate = addDaysToDate(today, 365);

  function submit() {
    setError(null);
    startTransition(async () => {
      const r = await addAvailabilitySlots({ spaceId, startDate, endDate, weekdays, ranges });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      toast.success(r.message);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-sans text-base">
          <CalendarPlus className="size-4.5" /> Add open times
        </CardTitle>
        <CardDescription>Create repeating slots for a date range (up to {MAX_SLOT_RANGE_DAYS} days at once).</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <Button
              key={p.label}
              type="button"
              size="xs"
              variant="secondary"
              onClick={() => {
                setWeekdays(p.weekdays);
                setRanges(p.ranges);
              }}
            >
              {p.label}
            </Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field>
            <FieldLabel htmlFor="slot-from">From</FieldLabel>
            <Input id="slot-from" type="date" min={today} max={maxDate} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="slot-to">Until</FieldLabel>
            <Input id="slot-to" type="date" min={startDate || today} max={maxDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">On these days</legend>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((d) => {
              const on = weekdays.includes(d.value);
              return (
                <button
                  key={d.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setWeekdays((w) => (on ? w.filter((x) => x !== d.value) : [...w, d.value]))}
                  className={cn(
                    "h-9 w-12 rounded-lg border text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                    on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
                  )}
                >
                  {d.short}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">Time slots each day</legend>
          {ranges.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2">
              <TimeSelect
                id={`range-${i}-start`}
                label={`Slot ${i + 1} start`}
                value={r.start}
                to={47}
                onChange={(v) => setRanges((rs) => rs.map((x, j) => (j === i ? { ...x, start: v } : x)))}
              />
              <span className="text-sm text-muted-foreground">to</span>
              <TimeSelect
                id={`range-${i}-end`}
                label={`Slot ${i + 1} end`}
                value={r.end}
                from={1}
                onChange={(v) => setRanges((rs) => rs.map((x, j) => (j === i ? { ...x, end: v } : x)))}
              />
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => setRanges((rs) => rs.filter((_, j) => j !== i))}
                disabled={ranges.length === 1}
                aria-label={`Remove slot ${i + 1}`}
              >
                <X />
              </Button>
            </div>
          ))}
          {ranges.length < 6 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                const last = ranges[ranges.length - 1];
                const lastEnd = last ? TIMES.indexOf(hhmm(last.end)) : 18;
                const start = TIMES[Math.min(lastEnd + 2, 46)];
                const end = TIMES[Math.min(lastEnd + 6, 48)];
                setRanges((rs) => [...rs, { start, end }]);
              }}
            >
              <Plus /> Add another slot
            </Button>
          )}
        </fieldset>
        <FormAlert message={error} />
        <Button onClick={submit} disabled={pending} className="w-full">
          {pending && <Loader2 className="animate-spin" />} Add slots
        </Button>
      </CardContent>
    </Card>
  );
}

function BlockTimeCard({ spaceId, today }: { spaceId: string; today: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(today);
  const [wholeDay, setWholeDay] = useState(true);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("13:00");
  const [reason, setReason] = useState("");

  function submit() {
    setError(null);
    startTransition(async () => {
      const r = await addBlockedPeriod({ spaceId, date, wholeDay, start: wholeDay ? "" : start, end: wholeDay ? "" : end, reason });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      toast.success(r.message);
      setReason("");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-sans text-base">
          <Ban className="size-4.5" /> Block time
        </CardTitle>
        <CardDescription>For maintenance, holidays or your own events. Blocked time can&apos;t be requested.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field>
          <FieldLabel htmlFor="block-date">Date</FieldLabel>
          <Input id="block-date" type="date" min={today} max={addDaysToDate(today, 365)} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <label htmlFor="block-whole-day" className="flex cursor-pointer items-center justify-between gap-3 rounded-md border p-3 text-sm">
          Whole day
          <NativeSwitch id="block-whole-day" checked={wholeDay} onChange={(ev) => setWholeDay(ev.currentTarget.checked)} />
        </label>
        {!wholeDay && (
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <TimeSelect id="block-start" label="Block start" value={start} onChange={setStart} to={47} />
            <span className="text-sm text-muted-foreground">to</span>
            <TimeSelect id="block-end" label="Block end" value={end} onChange={setEnd} from={1} />
          </div>
        )}
        <Field>
          <FieldLabel htmlFor="block-reason">Note (optional)</FieldLabel>
          <Input id="block-reason" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Society AGM" />
          <FieldDescription>Only you and your team see this note.</FieldDescription>
        </Field>
        <FormAlert message={error} />
        <Button onClick={submit} disabled={pending} variant="outline" className="w-full">
          {pending && <Loader2 className="animate-spin" />} Block this time
        </Button>
      </CardContent>
    </Card>
  );
}
