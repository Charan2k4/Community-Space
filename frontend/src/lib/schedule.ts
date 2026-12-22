/**
 * Pure helpers that turn a space's public schedule (available slots, blocked
 * periods and accepted bookings) into free time windows for the booking form.
 * The database re-checks everything on submit; this only guides the user.
 */
import type { ScheduleEntry } from "@/types/app";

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
  const taken = forDate.filter((e) => e.kind !== "available").map(toWindow);
  if (notBefore !== undefined) taken.push({ start: 0, end: notBefore });
  return subtractWindows(available, taken);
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
