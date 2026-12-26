import { z } from "zod";

/** Uniform return type of every Server Action. */
export type ActionResult<T = null> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

export function ok<T>(data: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}

export function fail(error: string, fieldErrors?: Record<string, string[] | undefined>): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}

export function failFromZod(error: z.ZodError): ActionResult<never> {
  const flat = z.flattenError(error);
  const first = flat.formErrors[0] ?? Object.values(flat.fieldErrors).flat()[0];
  return fail(first ? String(first) : "Please check the highlighted fields.", flat.fieldErrors as Record<string, string[]>);
}

interface DbErrorLike {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
}

/** Friendly messages for named constraints (raised as 23xxx errors). */
const CONSTRAINT_MESSAGES: Record<string, string> = {
  bookings_no_overlapping_accepted: "This time slot has already been booked.",
  bookings_no_duplicate_pending: "You already have a pending request for this space at an overlapping time.",
  space_availability_no_overlap: "This slot overlaps an availability slot you already added for that day.",
  spaces_pricing_consistent: "Paid and discounted spaces need a price above zero and a pricing unit.",
  women_only_implies_friendly: "A women-only space must also be marked as women-friendly.",
  favorites_user_id_space_id_key: "This space is already in your favourites.",
  organization_members_organization_id_user_id_key: "That person is already a member.",
  profiles_email_lower_idx: "An account with that email already exists.",
  space_photos_storage_path_key: "That photo has already been added.",
};

/**
 * Turns a PostgREST / PostgreSQL error into a message that is safe to show.
 * Our own database functions raise user-friendly messages (P0001 / P0002 and
 * custom 42501 errors); internal errors are logged on the server and replaced
 * by the fallback text so no internals leak to the browser.
 */
export function friendlyDbError(error: DbErrorLike | null | undefined, fallback = "Something went wrong. Please try again."): string {
  if (!error) return fallback;
  const code = error.code ?? "";
  // Database identifiers and messages use "organization"; the interface uses British spelling.
  const message = (error.message ?? "").replace(/(o)rganization/gi, "$1rganisation");

  if (code === "P0001" || code === "P0002") return message || fallback;

  if (code === "42501") {
    if (/row-level security|permission denied/i.test(message)) {
      return "You do not have permission to do that.";
    }
    return message || "You do not have permission to do that.";
  }

  if (code.startsWith("23")) {
    const constraint = Object.keys(CONSTRAINT_MESSAGES).find((name) => message.includes(name));
    if (constraint) return CONSTRAINT_MESSAGES[constraint];
    if (code === "23505") return "That already exists.";
    if (code === "23514") return "Some of the values are not allowed. Please review the form.";
    if (code === "23503") return "This item is linked to other records and cannot be changed that way.";
  }

  if (code === "PGRST116") return "We could not find that item.";

  console.error("[db-error]", { code, message, details: error.details, hint: error.hint });
  return fallback;
}

/** Normalises FormData / unknown input into a plain object for Zod. */
export function formDataToObject(formData: FormData): Record<string, FormDataEntryValue | FormDataEntryValue[]> {
  const result: Record<string, FormDataEntryValue | FormDataEntryValue[]> = {};
  for (const [key, value] of formData.entries()) {
    const existing = result[key];
    if (existing === undefined) result[key] = value;
    else if (Array.isArray(existing)) existing.push(value);
    else result[key] = [existing, value];
  }
  return result;
}
