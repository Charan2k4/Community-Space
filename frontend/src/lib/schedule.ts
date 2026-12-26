/**
 * Pure helpers that turn a space's public schedule (available slots, blocked
 * periods, accepted bookings and pending requests) into free time windows for the booking form.
 * The database re-checks everything on submit; this only guides the user.
 */
import type { ScheduleEntry } from "@/types/app";

/** How far ahead calendars look (the database function allows 120 days per call). */
export const SCHEDULE_DAYS = 90;

export interface Window {
  start: number; // minutes since midnight
  end: number; // minutes since midnight (1440 = midnight / end of day)
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Merge overlapping or touching windows. */
export function mergeWindows(windows: Window[]): Window[] {
  const sorted = [...windows].filter((w) => w.end > w.start).sort((a, b) => a.start - b.start);
  const merged: Window[] = [];
  for (const w of sorted) {
    const last = merged[merged.length - 1];
    if (last && w.start <= last.end) last.end = Math.max(last.end, w.end);
    else merged.push({ ...w });
  }
  return merged;
}

/** Remove the `cut` windows from `base` windows. */
export function subtractWindows(base: Window[], cut: Window[]): Window[] {
  let result = mergeWindows(base);
  for (const c of mergeWindows(cut)) {
    const next: Window[] = [];
    for (const w of result) {
      if (c.end <= w.start || c.start >= w.end) {
        next.push(w);
        continue;
      }
      if (c.start > w.start) next.push({ start: w.start, end: c.start });
      if (c.end < w.end) next.push({ start: c.end, end: w.end });
    }
    result = next;
  }
  return result;
}

/** Free windows for one date (yyyy-MM-dd), optionally ignoring time before `notBefore` minutes. */
export function freeWindowsForDate(entries: ScheduleEntry[], date: string, notBefore?: number): Window[] {
  const forDate = entries.filter((e) => e.slot_date === date);
  const toWindow = (e: ScheduleEntry): Window => ({
    start: timeToMinutes(e.start_time),
    end: timeToMinutes(e.end_time),
  });
  const available = forDate.filter((e) => e.kind === "available").map(toWindow);
  const taken = forDate.filter((e) => e.kind === "blocked" || e.kind === "booked").map(toWindow); // pending requests hold nothing
  if (notBefore !== undefined) taken.push({ start: 0, end: notBefore });
  return subtractWindows(available, taken);
}

export type DayState = "available" | "pending" | "booked" | "unavailable";

/**
 * One state per calendar date, for the availability calendar:
 *  - available: at least `minMinutes` free and nobody else has asked;
 *  - pending: still free, but someone has asked for part of the day;
 *  - booked: opened by the provider and now taken by accepted bookings;
 *  - unavailable: never opened, blocked or already over.
 */
export function dayState(entries: ScheduleEntry[], date: string, notBefore?: number, minMinutes = 30): DayState {
  const day = entries.filter((e) => e.slot_date === date);
  if (freeWindowsForDate(day, date, notBefore).some((w) => w.end - w.start >= minMinutes)) {
    return day.some((e) => e.kind === "pending") ? "pending" : "available";
  }
  return day.some((e) => e.kind === "booked") ? "booked" : "unavailable";
}

/** Dates (sorted) that still have at least `minMinutes` of free time. */
export function datesWithFreeTime(entries: ScheduleEntry[], minMinutes = 30, notBeforeByDate?: Record<string, number>): string[] {
  const dates = [...new Set(entries.filter((e) => e.kind === "available").map((e) => e.slot_date))].sort();
  return dates.filter((date) =>
    freeWindowsForDate(entries, date, notBeforeByDate?.[date]).some((w) => w.end - w.start >= minMinutes),
  );
}

/** Start-time options (every `step` minutes) that leave room for `minMinutes`. */
export function startTimeOptions(windows: Window[], step = 30, minMinutes = 30): string[] {
  const out: string[] = [];
  for (const w of windows) {
    const first = Math.ceil(w.start / step) * step;
    for (let t = first; t + minMinutes <= w.end; t += step) out.push(minutesToTime(t));
  }
  return out;
}

/** End-time options for a chosen start, staying inside the same free window. */
export function endTimeOptions(windows: Window[], start: string, step = 30, minMinutes = 30): string[] {
  const s = timeToMinutes(start);
  const w = windows.find((win) => s >= win.start && s < win.end);
  if (!w) return [];
  const out: string[] = [];
  for (let t = s + minMinutes; t <= w.end; t += step) out.push(minutesToTime(t));
  if (out[out.length - 1] !== minutesToTime(w.end) && w.end - s >= minMinutes && (w.end - s) % step !== 0) {
    out.push(minutesToTime(w.end));
  }
  return out;
}

export interface DaySlot extends Window {
  state: DayState;
}

/** What a day looks like hour by hour: free, asked for, booked and blocked parts, in time order. */
export function daySlots(entries: ScheduleEntry[], date: string, notBefore?: number): DaySlot[] {
  const day = entries.filter((e) => e.slot_date === date);
  const windows = (kind: string) =>
    mergeWindows(day.filter((e) => e.kind === kind).map((e) => ({ start: timeToMinutes(e.start_time), end: timeToMinutes(e.end_time) })));
  const tag = (list: Window[], state: DayState) => list.map((w) => ({ ...w, state }));
  const opened = windows("available");
  // Blocked time only matters where the provider had opened the space.
  const blockedInHours = windows("blocked").flatMap((b) =>
    opened.map((o) => ({ start: Math.max(o.start, b.start), end: Math.min(o.end, b.end) })).filter((w) => w.end > w.start),
  );
  return [
    ...tag(freeWindowsForDate(day, date, notBefore), "available"),
    ...tag(windows("pending"), "pending"),
    ...tag(windows("booked"), "booked"),
    ...tag(blockedInHours, "unavailable"),
  ].sort((a, b) => a.start - b.start || a.end - b.end);
}
