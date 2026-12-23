import { describe, expect, it } from "vitest";
import { registerSchema, safeNextPath } from "@/features/auth/schemas";
import { bookingRequestSchema } from "@/features/bookings/schemas";
import { addSlotsSchema, blockSchema, expandDates } from "@/features/availability/schemas";
import { spaceFormSchema } from "@/features/spaces/schemas";
import { emptySpaceForm } from "@/features/spaces/form-defaults";
import { exploreHref, parseExploreParams, toRpcArgs } from "@/features/discovery/search-params";
import { legacyCollectionHref } from "@/features/discovery/presets";

const UUID = "5f0c6f7e-2b7a-4d1e-9a3c-1b2c3d4e5f60";

describe("safeNextPath (open-redirect guard)", () => {
  it("allows same-site relative paths", () => {
    expect(safeNextPath("/spaces/abc?x=1")).toBe("/spaces/abc?x=1");
  });
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "", undefined, 42])(
    "rejects %s",
    (value) => {
      expect(safeNextPath(value)).toBe("/dashboard");
    },
  );
});

describe("registerSchema", () => {
  const base = {
    fullName: "Asha Patel",
    email: "asha@example.org",
    phone: "",
    password: "community1",
    confirmPassword: "community1",
    signupRole: "seeker",
    acceptTerms: true,
  };
  it("accepts a valid sign-up", () => {
    expect(registerSchema.safeParse(base).success).toBe(true);
  });
  it("never accepts admin as a sign-up role", () => {
    expect(registerSchema.safeParse({ ...base, signupRole: "admin" }).success).toBe(false);
  });
  it("requires matching passwords with a letter and a number", () => {
    expect(registerSchema.safeParse({ ...base, confirmPassword: "other1234" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "12345678", confirmPassword: "12345678" }).success).toBe(false);
  });
});

describe("bookingRequestSchema", () => {
  const base = {
    spaceId: UUID,
    bookingDate: "2027-01-10",
    startTime: "10:00",
    endTime: "12:00",
    purpose: "workshop",
    activityDescription: "Digital literacy workshop for women",
    expectedAttendees: 20,
    resourcesRequired: [],
    additionalNote: "",
    organizationId: null,
  };
  it("accepts a valid request, including an end time of midnight", () => {
    expect(bookingRequestSchema.safeParse(base).success).toBe(true);
    expect(bookingRequestSchema.safeParse({ ...base, startTime: "22:00", endTime: "24:00" }).success).toBe(true);
  });
  it("rejects inverted, too-short and malformed times", () => {
    expect(bookingRequestSchema.safeParse({ ...base, startTime: "12:00", endTime: "10:00" }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...base, endTime: "10:10" }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...base, startTime: "25:00" }).success).toBe(false);
  });
  it("rejects non-positive attendees and short descriptions", () => {
    expect(bookingRequestSchema.safeParse({ ...base, expectedAttendees: 0 }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...base, activityDescription: "hi" }).success).toBe(false);
  });
});

describe("space form", () => {
  const valid = () => {
    const f = emptySpaceForm();
    f.details = {
      ...f.details,
      spaceName: "Sunrise Hall",
      description: "A bright hall with chairs, fans and a small stage.",
      address: "12 MG Road",
      neighbourhood: "Kothrud",
      city: "Pune",
      state: "Maharashtra",
      postalCode: "411038",
      suitablePurposes: ["workshop"],
    };
    return f;
  };
  it("accepts a complete free listing", () => {
    expect(spaceFormSchema.safeParse(valid()).success).toBe(true);
  });
  it("requires a price and unit for paid or discounted listings", () => {
    const f = valid();
    f.details.pricingType = "paid";
    expect(spaceFormSchema.safeParse(f).success).toBe(false);
    f.details.priceAmount = 500;
    f.details.pricingUnit = "hour";
    expect(spaceFormSchema.safeParse(f).success).toBe(true);
  });
  it("requires both coordinates or neither", () => {
    const f = valid();
    f.details.latitude = 18.5;
    expect(spaceFormSchema.safeParse(f).success).toBe(false);
  });
});

describe("availability inputs", () => {
  it("expands a date range by weekday", () => {
    // 2027-01-04 is a Monday.
    expect(expandDates("2027-01-04", "2027-01-10", [1, 3])).toEqual(["2027-01-04", "2027-01-06"]);
  });
  it("limits bulk ranges to 92 days and requires end >= start", () => {
    const base = { spaceId: UUID, weekdays: [1], ranges: [{ start: "09:00", end: "17:00" }] };
    expect(addSlotsSchema.safeParse({ ...base, startDate: "2027-01-01", endDate: "2027-03-01" }).success).toBe(true);
    expect(addSlotsSchema.safeParse({ ...base, startDate: "2027-01-01", endDate: "2027-06-01" }).success).toBe(false);
    expect(addSlotsSchema.safeParse({ ...base, startDate: "2027-02-01", endDate: "2027-01-01" }).success).toBe(false);
  });
  it("needs start/end times for partial-day blocks", () => {
    const base = { spaceId: UUID, date: "2027-01-01", reason: "" };
    expect(blockSchema.safeParse({ ...base, wholeDay: true, start: "", end: "" }).success).toBe(true);
    expect(blockSchema.safeParse({ ...base, wholeDay: false, start: "", end: "" }).success).toBe(false);
    expect(blockSchema.safeParse({ ...base, wholeDay: false, start: "14:00", end: "10:00" }).success).toBe(false);
  });
});

describe("explore URL params", () => {
  it("drops unknown values instead of failing", () => {
    const f = parseExploreParams({ category: "community_hall,hacker", sort: "drop table", page: "-3", capacity: "abc" });
    expect(f.category).toEqual(["community_hall"]);
    expect(f.sort).toBe("relevance");
    expect(f.page).toBe(1);
    expect(f.capacity).toBeNull();
  });
  it("turns the legacy women-NGO collection link into explicit, visible filters", () => {
    const href = legacyCollectionHref(parseExploreParams({ collection: "women-ngo" }));
    const f = parseExploreParams(Object.fromEntries(new URL(href!, "http://x").searchParams));
    expect(f.collection).toBe("");
    expect(f.women).toContain("women_friendly");
    expect(f.purpose.length).toBeGreaterThan(0);
    expect(f.price).toEqual(["free", "discounted", "low_cost"]);
  });
  it("never adds filters that are not in the URL (no hidden collection filters)", () => {
    const args = toRpcArgs(parseExploreParams({ collection: "women-ngo" }));
    expect(args.p_women_friendly).toBe(false);
    expect(args.p_purposes).toBeUndefined();
    expect(args.p_price_tiers).toBeUndefined();
  });
  it("maps filters to RPC arguments with paging", () => {
    const args = toRpcArgs(parseExploreParams({ q: "hall", page: "3", women: "washroom" }));
    expect(args.p_query).toBe("hall");
    expect(args.p_washroom).toBe(true);
    expect(args.p_offset).toBe(24);
  });
  it("builds clean URLs", () => {
    expect(exploreHref({ q: "hall", page: 1, sort: "relevance", category: [] })).toBe("/explore?q=hall");
  });
});
