import { format, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { PRICING_UNIT_LABELS } from "@/lib/constants";
import type { PricingType, PricingUnit } from "@/types/app";
import { DEFAULT_TIMEZONE } from "@/lib/constants";

const currencyFormatters = new Map<string, Intl.NumberFormat>();

export function formatMoney(amount: number, currency = "INR"): string {
  let formatter = currencyFormatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    });
    currencyFormatters.set(currency, formatter);
  }
  return formatter.format(amount);
}

export function formatPrice(
  pricingType: PricingType,
  amount: number | null,
  unit: PricingUnit | null,
  currency = "INR",
): string {
  if (pricingType === "free" || amount === null || unit === null) return "Free";
  return `${formatMoney(Number(amount), currency)} ${PRICING_UNIT_LABELS[unit]}`;
}

/** "14:30:00" -> "2:30 PM"; "24:00:00" -> "Midnight". Times are wall-clock values. */
export function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  if (h === 24 || (h === 0 && m === 0 && time.startsWith("24"))) return "Midnight";
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** "2026-12-29" (a calendar date) -> "Tue, 29 Dec 2026". */
export function formatDate(date: string, pattern = "EEE, d MMM yyyy"): string {
  return format(parseISO(date), pattern);
}

/** A timestamptz shown in a given time zone (defaults to India). */
export function formatDateTime(value: string, timeZone: string = DEFAULT_TIMEZONE): string {
  return formatInTimeZone(new Date(value), timeZone, "d MMM yyyy, h:mm a");
}

/** Today's calendar date ("yyyy-MM-dd") in a time zone. */
export function todayInTimeZone(timeZone: string = DEFAULT_TIMEZONE, now: Date = new Date()): string {
  return formatInTimeZone(now, timeZone, "yyyy-MM-dd");
}

/** Current wall-clock "yyyy-MM-dd HH:mm" in a time zone (sortable string). */
export function nowStampInTimeZone(timeZone: string = DEFAULT_TIMEZONE, now: Date = new Date()): string {
  return formatInTimeZone(now, timeZone, "yyyy-MM-dd HH:mm");
}

/** True when a date + wall-clock time in the space's zone is already in the past. */
export function isPastInTimeZone(date: string, time: string, timeZone: string, now: Date = new Date()): boolean {
  return `${date} ${time.slice(0, 5)}` <= nowStampInTimeZone(timeZone, now);
}

export function addDaysToDate(date: string, days: number): string {
  const d = parseISO(date);
  d.setDate(d.getDate() + days);
  return format(d, "yyyy-MM-dd");
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
