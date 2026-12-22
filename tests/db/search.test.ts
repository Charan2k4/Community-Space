import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { TestDb, createSpace, addAvailability, requestBooking } from "./helpers";

let db: TestDb;
// A unique city keeps this file's listings separate from other test files.
const CITY = `Searchpur${randomUUID().slice(0, 8)}`;
const ids: Record<string, string> = {};
let ownerId: string;

beforeAll(async () => {
  db = await TestDb.connect();
  ownerId = await db.createUser({ signupRole: "owner" });
  const owner = db.as(ownerId);

  ids.hall = await createSpace(owner, {
    ownerId, city: CITY, neighbourhood: "Gandhi Nagar", name: "Lakshmi Community Hall",
    category: "community_hall", capacity: 120, purposes: ["community_event", "self_help_group"],
    facilities: ["chairs", "projector", "wheelchair_access"], pricingType: "free",
  });
  ids.classroom = await createSpace(owner, {
    ownerId, city: CITY, neighbourhood: "Labbipet", name: "Sunrise Classroom",
    category: "classroom", capacity: 30, purposes: ["financial_literacy", "training"],
    facilities: ["whiteboard", "chairs"], pricingType: "paid", price: 250, unit: "hour",
  });
  ids.auditorium = await createSpace(owner, {
    ownerId, city: CITY, neighbourhood: "Gandhi Nagar", name: "City Auditorium",
    category: "auditorium", capacity: 400, purposes: ["cultural_event"],
    facilities: ["sound_system", "stage", "projector"], pricingType: "paid", price: 5000, unit: "day",
  });
  ids.studio = await createSpace(owner, {
    ownerId, city: CITY, neighbourhood: "Patamata", name: "Craft Studio",
    category: "studio", capacity: 15, purposes: ["vocational_training", "entrepreneurship"],
    facilities: ["tables"], pricingType: "discounted", price: 900, unit: "day",
  });
  ids.draft = await createSpace(owner, {
    ownerId, city: CITY, name: "Hidden Draft Room", status: "draft",
  });

  await owner.query(
    `update public.space_women_features
        set women_only = true, washroom_available = true, childcare_available = true,
            women_led_provider = true, privacy_features = '{private_room}'
      where space_id = $1`,
    [ids.studio],
  );
  await owner.query(
    `update public.space_women_features
        set women_friendly = true, washroom_available = true, security_features = '{cctv}'
      where space_id = $1`,
    [ids.hall],
  );
});

afterAll(async () => {
  await db.close();
});

type Result = { id: string; space_name: string; total_count: string; is_low_cost: boolean; cover_photo_path: string | null };

async function search(params: Record<string, unknown> = {}) {
  const names = Object.keys(params);
  const args = [`p_location => $1`, ...names.map((n, i) => `${n} => $${i + 2}`)].join(", ");
  return db.anon().query<Result>(`select * from public.search_spaces(${args})`, [CITY, ...names.map((n) => params[n])]);
}

const idsOf = (rows: Result[]) => rows.map((r) => r.id).sort();

describe("search_spaces", () => {
  it("returns only published listings", async () => {
    const rows = await search();
    expect(idsOf(rows)).toEqual([ids.hall, ids.classroom, ids.auditorium, ids.studio].sort());
    expect(Number(rows[0].total_count)).toBe(4);
  });

  it("searches by space name, including partial words", async () => {
    expect(idsOf(await search({ p_query: "Sunrise" }))).toEqual([ids.classroom]);
    expect(idsOf(await search({ p_query: "audit" }))).toEqual([ids.auditorium]);
  });

  it("searches by neighbourhood and intended activity", async () => {
    expect(idsOf(await search({ p_query: "Labbipet" }))).toEqual([ids.classroom]);
    expect(idsOf(await search({ p_query: "financial literacy" }))).toEqual([ids.classroom]);
  });

  it("filters by location text", async () => {
    const rows = await db.anon().query<Result>(
      "select * from public.search_spaces(p_location => $1)",
      [`${CITY.slice(0, 9)}`],
    );
    expect(rows.length).toBeGreaterThanOrEqual(4);
    const none = await db.anon().query<Result>("select * from public.search_spaces(p_location => 'Nowhere-xyz')");
    expect(none).toHaveLength(0);
  });

  it("filters by category and purpose", async () => {
    expect(idsOf(await search({ p_categories: "{classroom,studio}" }))).toEqual([ids.classroom, ids.studio].sort());
    expect(idsOf(await search({ p_purposes: "{entrepreneurship,self_help_group}" }))).toEqual([ids.hall, ids.studio].sort());
  });

  it("requires every selected facility", async () => {
    expect(idsOf(await search({ p_facilities: "{projector}" }))).toEqual([ids.hall, ids.auditorium].sort());
    expect(idsOf(await search({ p_facilities: "{projector,stage}" }))).toEqual([ids.auditorium]);
  });

  it("filters by price tier using the configurable low-cost thresholds", async () => {
    expect(idsOf(await search({ p_price_tiers: "{free}" }))).toEqual([ids.hall]);
    expect(idsOf(await search({ p_price_tiers: "{paid}" }))).toEqual([ids.classroom, ids.auditorium].sort());
    expect(idsOf(await search({ p_price_tiers: "{discounted}" }))).toEqual([ids.studio]);
    // Defaults: hour <= 300 and day <= 2000 are low-cost.
    expect(idsOf(await search({ p_price_tiers: "{low_cost}" }))).toEqual([ids.classroom, ids.studio].sort());

    // Raise the day threshold (admin only) and the auditorium becomes low-cost.
    const adminId = await db.createUser();
    await db.grantAdmin(adminId);
    await db.as(adminId).query(
      `update public.platform_settings
          set value = jsonb_set(value, '{low_cost_max,day}', '6000') where key = 'affordability'`,
    );
    expect(idsOf(await search({ p_price_tiers: "{low_cost}" }))).toEqual([ids.classroom, ids.auditorium, ids.studio].sort());
    await db.as(adminId).query(
      `update public.platform_settings
          set value = jsonb_set(value, '{low_cost_max,day}', '2000') where key = 'affordability'`,
    );

    const notAdmin = await db.createUser();
    const changed = await db
      .as(notAdmin)
      .query("update public.platform_settings set value = '{}' where key = 'affordability' returning key");
    expect(changed).toHaveLength(0);
  });

  it("filters by minimum capacity", async () => {
    expect(idsOf(await search({ p_min_capacity: 100 }))).toEqual([ids.hall, ids.auditorium].sort());
  });

  it("supports women-focused filters", async () => {
    expect(idsOf(await search({ p_women_friendly: true }))).toEqual([ids.hall, ids.studio].sort());
    expect(idsOf(await search({ p_women_only: true }))).toEqual([ids.studio]);
    expect(idsOf(await search({ p_women_led: true }))).toEqual([ids.studio]);
    expect(idsOf(await search({ p_washroom: true }))).toEqual([ids.hall, ids.studio].sort());
    expect(idsOf(await search({ p_childcare: true }))).toEqual([ids.studio]);
    expect(idsOf(await search({ p_privacy: true }))).toEqual([ids.studio]);
    expect(idsOf(await search({ p_security: true }))).toEqual([ids.hall]);
    expect(idsOf(await search({ p_menstrual_hygiene: true }))).toEqual([]);
  });

  it("combines multiple filters", async () => {
    const rows = await search({ p_women_friendly: true, p_price_tiers: "{free,low_cost}", p_min_capacity: 10 });
    expect(idsOf(rows)).toEqual([ids.hall, ids.studio].sort());
  });

  it("filters by availability on a date", async () => {
    const day = await db.localDate(10);
    await addAvailability(db.as(ownerId), ids.hall, day, "09:00", "12:00");
    await addAvailability(db.as(ownerId), ids.classroom, day, "09:00", "12:00");
    // The classroom's only slot gets fully booked.
    const seeker = await db.createUser();
    const bookingId = await requestBooking(db.as(seeker), {
      spaceId: ids.classroom, requesterId: seeker, date: day, start: "09:00", end: "12:00", attendees: 10,
    });
    await db.as(ownerId).query("select public.decide_booking($1, 'accepted')", [bookingId]);

    expect(idsOf(await search({ p_available_on: day }))).toEqual([ids.hall]);
  });

  it("sorts and paginates on the database", async () => {
    const page1 = await search({ p_sort: "capacity_desc", p_limit: 2, p_offset: 0 });
    const page2 = await search({ p_sort: "capacity_desc", p_limit: 2, p_offset: 2 });
    expect(page1.map((r) => r.id)).toEqual([ids.auditorium, ids.hall]);
    expect(page2.map((r) => r.id)).toEqual([ids.classroom, ids.studio]);
    expect(Number(page2[0].total_count)).toBe(4);
  });

  it("treats LIKE wildcards in the query literally", async () => {
    expect(await search({ p_query: "%" })).toHaveLength(0);
  });

  it("returns the first photo as the cover", async () => {
    await db.as(ownerId).query(
      "insert into public.space_photos (space_id, storage_path, display_order) values ($1, $2, 1), ($1, $3, 0)",
      [ids.hall, `${ids.hall}/second.jpg`, `${ids.hall}/first.jpg`],
    );
    const [row] = await search({ p_query: "Lakshmi" });
    expect(row.cover_photo_path).toBe(`${ids.hall}/first.jpg`);
  });
});
