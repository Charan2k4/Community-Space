import { z } from "zod";

export const uuidSchema = z.uuid("Invalid identifier.");

/** "HH:MM" 24-hour wall-clock time; "24:00" means end of day. */
export const timeSchema = z
  .string()
  .regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/, "Use a valid time (HH:MM).");

/** Calendar date "yyyy-MM-dd". */
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.");

export const optionalText = (max: number, message?: string) =>
  z
    .string()
    .trim()
    .max(max, message ?? `Use ${max} characters or fewer.`);

export const phoneSchema = z
  .string()
  .trim()
  .max(30)
  .refine((v) => v === "" || /^\+?[0-9][0-9\s-]{6,19}$/.test(v), "Enter a valid phone number (digits, spaces, + or -).");

export const emailSchema = z.email("Enter a valid email address.").max(320);

export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** Empty strings from optional inputs become null before saving. */
export function emptyToNull(value: string | null | undefined): string | null {
  const v = (value ?? "").trim();
  return v === "" ? null : v;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Cheap guard for route params before they reach the database. */
export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}
