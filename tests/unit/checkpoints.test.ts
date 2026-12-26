import { describe, expect, it } from "vitest";
import { checklistItemSchema, checklistKey, listingDecisionSchema, organizationDecisionSchema, restrictionSchema } from "@/features/admin/schemas";
import { slotTimesSchema } from "@/features/availability/schemas";
import { friendlyDbError } from "@/lib/action-result";
import { notificationHref } from "@/features/notifications/links";
import { reportSchema } from "@/features/reports/schemas";
import { answersFromFormData, evidenceSchema, verificationDecisionSchema } from "@/features/verification/schemas";
import { isPlatformVerified, isVerificationExpired } from "@/features/verification/status";
import { activeNavHref, ariaCurrent, mainNavSection } from "@/lib/navigation";
import { dayState, daySlots } from "@/lib/schedule";
import type { ScheduleEntry } from "@/types/app";

const ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

describe("active navigation", () => {
  it.each([
    ["/", "home"],
    ["/explore", "explore"],
    [`/spaces/${ID}`, "explore"],
    [`/organizations/${ID}`, "explore"],
    ["/how-it-works", "howItWorks"],
    ["/dashboard/requests", "myRequests"],
    [`/dashboard/requests/${ID}`, "myRequests"],
    ["/dashboard/spaces/new", "listSpace"],
    ["/dashboard/spaces", null],
    ["/dashboard", null],
    ["/admin/listings", null],
    ["/login", null],
    ["/explorers", null],
  ])("%s belongs to %s", (path, section) => expect(mainNavSection(path)).toBe(section));

  it("lights up one side-navigation link, the most specific one", () => {
    const items = [{ href: "/dashboard", exact: true }, { href: "/dashboard/spaces" }, { href: "/dashboard/spaces/new" }, { href: "/dashboard/bookings" }];
    expect(activeNavHref("/dashboard", items)).toBe("/dashboard");
    expect(activeNavHref(`/dashboard/spaces/${ID}/availability`, items)).toBe("/dashboard/spaces");
    expect(activeNavHref("/dashboard/spaces/new", items)).toBe("/dashboard/spaces/new");
    expect(activeNavHref("/dashboard/unknown", items)).toBeNull();
  });

  it("separates the page itself from a page inside the section", () => {
    expect(ariaCurrent("/explore", "/explore", true)).toBe("page");
    expect(ariaCurrent(`/spaces/${ID}`, "/explore", true)).toBe("true");
    expect(ariaCurrent("/explore", "/explore", false)).toBeUndefined();
  });
});

describe("calendar states", () => {
  const D = "2027-01-05";
  const e = (kind: string, start_time: string, end_time: string, slot_date = D): ScheduleEntry => ({ kind, slot_date, start_time, end_time });
  const open = e("available", "09:00:00", "12:00:00");

  it("gives every day exactly one state", () => {
    expect(dayState([open], D)).toBe("available");
    expect(dayState([open, e("pending", "09:00:00", "10:00:00")], D)).toBe("pending");
    expect(dayState([open, e("booked", "09:00:00", "12:00:00")], D)).toBe("booked");
    expect(dayState([open, e("blocked", "00:00:00", "24:00:00")], D)).toBe("unavailable");
    expect(dayState([open], "2027-01-06")).toBe("unavailable");
  });
  it("keeps a day with a booking available while there is still free time", () => {
    expect(dayState([open, e("booked", "09:00:00", "10:00:00")], D)).toBe("available");
  });
  it("does not treat a pending request as a reservation", () => {
    expect(dayState([open, e("pending", "09:00:00", "12:00:00")], D)).toBe("pending");
    expect(daySlots([open, e("pending", "09:00:00", "12:00:00")], D)).toContainEqual({ start: 540, end: 720, state: "available" });
  });
  it("closes today once its last hours have passed", () => {
    expect(dayState([open], D, 11 * 60 + 45)).toBe("unavailable");
    expect(dayState([open], D, 11 * 60)).toBe("available");
  });
  it("lists the parts of a day in order and hides blocks outside opening hours", () => {
    const slots = daySlots([open, e("booked", "10:00:00", "11:00:00"), e("blocked", "11:30:00", "18:00:00"), e("blocked", "20:00:00", "21:00:00")], D);
    expect(slots).toEqual([
      { start: 540, end: 600, state: "available" },
      { start: 600, end: 660, state: "booked" },
      { start: 660, end: 690, state: "available" },
      { start: 690, end: 720, state: "unavailable" },
    ]);
  });
});

describe("Platform Verified", () => {
  const now = new Date("2027-01-05T00:00:00Z");
  const row = (verification_status: "unverified" | "pending" | "verified", verified_until: string | null) => ({ verification_status, verified_until }) as Parameters<typeof isPlatformVerified>[0];
  it("needs an administrator's decision that has not expired", () => {
    expect(isPlatformVerified(row("verified", "2027-02-01T00:00:00Z"), now)).toBe(true);
    expect(isPlatformVerified(row("verified", "2027-01-01T00:00:00Z"), now)).toBe(false);
    expect(isVerificationExpired(row("verified", "2027-01-01T00:00:00Z"), now)).toBe(true);
    expect(isPlatformVerified(row("unverified", "2027-02-01T00:00:00Z"), now)).toBe(false);
    expect(isPlatformVerified(row("verified", null), now)).toBe(false);
    expect(isPlatformVerified(null, now)).toBe(false);
  });
});

describe("decisions need a reason unless they approve", () => {
  it("for listings, organisations, verification and accounts", () => {
    expect(listingDecisionSchema.safeParse({ spaceId: ID, decision: "approved", comments: "" }).success).toBe(true);
    expect(listingDecisionSchema.safeParse({ spaceId: ID, decision: "rejected", comments: "  " }).success).toBe(false);
    expect(listingDecisionSchema.safeParse({ spaceId: ID, decision: "published", comments: "x" }).success).toBe(false);
    expect(organizationDecisionSchema.safeParse({ organizationId: ID, decision: "rejected", comments: "" }).success).toBe(false);
    const v = { requestId: ID, missing: [], validMonths: "12" };
    expect(verificationDecisionSchema.safeParse({ ...v, decision: "verified", comments: "" }).success).toBe(true);
    expect(verificationDecisionSchema.safeParse({ ...v, decision: "changes_requested", comments: "" }).success).toBe(false);
    expect(verificationDecisionSchema.safeParse({ ...v, decision: "verified", comments: "", validMonths: "0" }).success).toBe(false);
    expect(restrictionSchema.safeParse({ userId: ID, restricted: true, reason: "" }).success).toBe(false);
    expect(restrictionSchema.safeParse({ userId: ID, restricted: false, reason: "" }).success).toBe(true);
  });
});

describe("verification answers, evidence and checklist items", () => {
  it("reads only answered items from the form", () => {
    const f = new FormData();
    f.set("answer_washroom_access", "yes");
    f.set("details_washroom_access", "Ground floor");
    f.set("answer_lighting", "");
    f.set("details_lighting", "ignored");
    expect(answersFromFormData(f)).toEqual([{ item_key: "washroom_access", answer: "yes", details: "Ground floor" }]);
  });
  it("accepts images and PDFs up to 5 MB only", () => {
    const file = { requestId: ID, itemKey: "washroom_access", storagePath: `${ID}/${ID}/a.pdf`, fileName: "a.pdf", mimeType: "application/pdf", sizeBytes: 1000 };
    expect(evidenceSchema.safeParse(file).success).toBe(true);
    expect(evidenceSchema.safeParse({ ...file, mimeType: "text/html" }).success).toBe(false);
    expect(evidenceSchema.safeParse({ ...file, sizeBytes: 5 * 1024 * 1024 + 1 }).success).toBe(false);
  });
  it("makes a valid database key from any title", () => {
    for (const title of ["Fire exits (2)", "24-hour guard", "महिला", "A"]) {
      const key = checklistKey(title);
      expect(key, title).toMatch(/^[a-z][a-z0-9_]{2,60}$/);
      expect(checklistItemSchema.shape.key.safeParse(key).success).toBe(true);
    }
    expect(checklistKey("Fire exits (2)")).toBe("fire_exits_2");
  });
});

describe("other inputs", () => {
  it("asks for a real description in a report", () => {
    const report = { category: "incorrect_facilities", description: "The projector was not working.", spaceId: ID, bookingId: null };
    expect(reportSchema.safeParse(report).success).toBe(true);
    expect(reportSchema.safeParse({ ...report, description: "Bad" }).success).toBe(false);
    expect(reportSchema.safeParse({ ...report, category: "made_up" }).success).toBe(false);
  });
  it("keeps slot times in order", () => {
    expect(slotTimesSchema.safeParse({ slotId: ID, start: "09:00", end: "12:00" }).success).toBe(true);
    expect(slotTimesSchema.safeParse({ slotId: ID, start: "12:00", end: "09:00" }).success).toBe(false);
  });
});

describe("notification destinations", () => {
  const n = (entity_type: string, audience: string, entity_id: string | null = ID) => notificationHref({ entity_type, audience, entity_id });
  it("opens the right side of the same booking", () => {
    expect(n("booking", "manager")).toBe(`/dashboard/bookings/${ID}`);
    expect(n("booking", "user")).toBe(`/dashboard/requests/${ID}`);
  });
  it("sends administrators to the administration area", () => {
    for (const type of ["space", "verification", "report", "organization"]) {
      expect(n(type, "admin")).toMatch(/^\/admin\//);
      expect(n(type, "manager")).toMatch(/^\/dashboard\//);
    }
  });
  it("falls back to the list", () => {
    expect(n("something_new", "user")).toBe("/dashboard/notifications");
    expect(n("booking", "user", null)).toBe("/dashboard/notifications");
  });
});

describe("database messages", () => {
  it("are shown with the spelling used in the interface", () => {
    expect(friendlyDbError({ code: "P0001", message: "An organization must keep one owner. Organizations need it." })).toBe(
      "An organisation must keep one owner. Organisations need it.",
    );
  });
  it("never leak internal errors", () => {
    expect(friendlyDbError({ code: "42501", message: "permission denied for table spaces" })).toBe("You do not have permission to do that.");
  });
});
