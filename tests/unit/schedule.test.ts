import { describe, expect, it } from "vitest";
import {
  datesWithFreeTime,
  endTimeOptions,
  freeWindowsForDate,
  mergeWindows,
  startTimeOptions,
  subtractWindows,
} from "@/lib/schedule";
import type { ScheduleEntry } from "@/types/app";

const entry = (kind: string, slot_date: string, start_time: string, end_time: string): ScheduleEntry => ({
  kind,
  slot_date,
  start_time,
  end_time,
});

describe("window arithmetic", () => {
  it("merges touching and overlapping windows", () => {
    expect(mergeWindows([{ start: 540, end: 720 }, { start: 720, end: 900 }, { start: 600, end: 660 }])).toEqual([
      { start: 540, end: 900 },
    ]);
  });

  it("subtracts taken time", () => {
    expect(subtractWindows([{ start: 540, end: 1020 }], [{ start: 600, end: 660 }, { start: 900, end: 1080 }])).toEqual([
      { start: 540, end: 600 },
      { start: 660, end: 900 },
    ]);
  });
});

describe("free windows from a schedule", () => {
  const schedule = [
    entry("available", "2027-01-05", "09:00:00", "12:00:00"),
    entry("available", "2027-01-05", "12:00:00", "17:00:00"),
    entry("booked", "2027-01-05", "10:00:00", "11:00:00"),
    entry("blocked", "2027-01-05", "15:00:00", "16:00:00"),
    entry("available", "2027-01-06", "09:00:00", "10:00:00"),
    entry("booked", "2027-01-06", "09:00:00", "10:00:00"),
  ];

  it("removes booked and blocked periods", () => {
    expect(freeWindowsForDate(schedule, "2027-01-05")).toEqual([
      { start: 540, end: 600 },
      { start: 660, end: 900 },
      { start: 960, end: 1020 },
    ]);
  });

  it("hides fully booked dates", () => {
    expect(datesWithFreeTime(schedule)).toEqual(["2027-01-05"]);
  });

  it("respects a not-before cut-off for today", () => {
    expect(freeWindowsForDate(schedule, "2027-01-05", 13 * 60)).toEqual([
      { start: 780, end: 900 },
      { start: 960, end: 1020 },
    ]);
  });

  it("offers start and end times within one free window", () => {
    const windows = freeWindowsForDate(schedule, "2027-01-05");
    expect(startTimeOptions(windows)).toEqual(["09:00", "09:30", "11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "14:00", "14:30", "16:00", "16:30"]);
    expect(endTimeOptions(windows, "13:30")).toEqual(["14:00", "14:30", "15:00"]);
    expect(endTimeOptions(windows, "10:30")).toEqual([]);
  });

  it("handles a slot running to midnight", () => {
    const windows = freeWindowsForDate([entry("available", "2027-01-07", "22:00:00", "24:00:00")], "2027-01-07");
    expect(endTimeOptions(windows, "23:00")).toEqual(["23:30", "24:00"]);
  });
});
