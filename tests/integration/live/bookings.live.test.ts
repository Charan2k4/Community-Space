import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anon, cleanupTestData, createPublishedSpace, createTestUser, localDate, type TestUser } from "./helpers";

let owner: TestUser;
let seekerA: TestUser;
let seekerB: TestUser;
let stranger: TestUser;
let spaceId: string;
const day = localDate(10);
const day2 = localDate(11);

async function request(user: TestUser, date: string, start: string, end: string) {
  return user.client
    .from("bookings")
    .insert({
      space_id: spaceId,
      requester_id: user.id,
      booking_date: date,
      start_time: start,
      end_time: end,
      purpose: "skill_development",
      activity_description: "Live test: tailoring workshop for a women's self-help group.",
      expected_attendees: 15,
      resources_required: ["Projector"],
    })
    .select("id, status")
    .single();
}

beforeAll(async () => {
  [owner, seekerA, seekerB, stranger] = await Promise.all([
    createTestUser({ role: "owner" }),
    createTestUser(),
    createTestUser(),
    createTestUser(),
  ]);
  spaceId = await createPublishedSpace(owner);
  for (const date of [day, day2]) {
    const { error } = await owner.client.from("space_availability").insert({ space_id: spaceId, available_date: date, start_time: "09:00", end_time: "18:00" });
    expect(error).toBeNull();
  }
});
afterAll(cleanupTestData);

describe("live: booking requests", () => {
  it("stores a valid request as pending, visible to requester and owner but not strangers", async () => {
    const { data, error } = await request(seekerA, day, "10:00", "12:00");
    expect(error).toBeNull();
    expect(data!.status).toBe("pending");
    expect((await owner.client.from("bookings").select("id").eq("id", data!.id)).data).toHaveLength(1);
    expect((await stranger.client.from("bookings").select("id").eq("id", data!.id)).data).toEqual([]);
    expect((await anon.from("bookings").select("id").eq("id", data!.id)).data ?? []).toEqual([]);
  });

  it("rejects requests outside availability, over capacity, or for resources not offered", async () => {
    expect((await request(seekerA, day, "07:00", "08:00")).error?.message).toMatch(/available/i);
    const over = await seekerA.client.from("bookings").insert({
      space_id: spaceId, requester_id: seekerA.id, booking_date: day, start_time: "13:00", end_time: "14:00",
      purpose: "workshop", activity_description: "Too many people for this hall.", expected_attendees: 500,
    });
    expect(over.error?.message).toMatch(/holds up to 40 people/i);
    const res = await seekerA.client.from("bookings").insert({
      space_id: spaceId, requester_id: seekerA.id, booking_date: day, start_time: "13:00", end_time: "14:00",
      purpose: "workshop", activity_description: "Needs equipment that is not offered.", expected_attendees: 5,
      resources_required: ["Helicopter"],
    });
    expect(res.error).not.toBeNull();
  });

  it("refuses requests during blocked periods", async () => {
    const block = await owner.client.from("space_unavailable_periods").insert({
      space_id: spaceId, unavailable_date: day, start_time: "16:00", end_time: "18:00", reason: "Maintenance",
    });
    expect(block.error).toBeNull();
    expect((await request(seekerB, day, "16:30", "17:30")).error?.message).toMatch(/blocked|unavailable|not available/i);
  });

  it("does not let requesters change status themselves", async () => {
    const { data } = await request(seekerB, day2, "09:00", "10:00");
    const upd = await seekerB.client.from("bookings").update({ status: "accepted" }).eq("id", data!.id).select("id");
    expect(upd.error ?? upd.data?.length === 0).toBeTruthy();
    const { data: row } = await seekerB.client.from("bookings").select("status").eq("id", data!.id).single();
    expect(row!.status).toBe("pending");
  });
});

describe("live: owner decisions & conflict prevention", () => {
  it("lets only the owner decide, with a response", async () => {
    const { data } = await request(seekerB, day2, "11:00", "12:00");
    const denied = await stranger.client.rpc("decide_booking", { p_booking_id: data!.id, p_decision: "accepted" });
    expect(denied.error).not.toBeNull();
    const rejected = await owner.client.rpc("decide_booking", { p_booking_id: data!.id, p_decision: "rejected", p_response: "Sorry, private event." });
    expect(rejected.error).toBeNull();
    expect(rejected.data).toMatchObject({ status: "rejected", owner_response: "Sorry, private event." });
  });

  it("accepts exactly one of two simultaneous overlapping acceptances", async () => {
    const a = await request(seekerA, day2, "14:00", "16:00");
    const b = await request(seekerB, day2, "15:00", "17:00");
    expect(a.error).toBeNull();
    expect(b.error).toBeNull();
    const results = await Promise.all([
      owner.client.rpc("decide_booking", { p_booking_id: a.data!.id, p_decision: "accepted" }),
      owner.client.rpc("decide_booking", { p_booking_id: b.data!.id, p_decision: "accepted" }),
    ]);
    const ok = results.filter((r) => !r.error);
    const failed = results.filter((r) => r.error);
    expect(ok).toHaveLength(1);
    expect(failed).toHaveLength(1);
    expect(failed[0].error!.message).toMatch(/already been booked/i);
  });

  it("shows booked time in the public schedule without personal details", async () => {
    const { data, error } = await anon.rpc("get_space_schedule", { p_space_id: spaceId, p_from: day2, p_to: day2 });
    expect(error).toBeNull();
    const booked = data!.filter((e) => e.kind === "booked");
    expect(booked.length).toBeGreaterThan(0);
    expect(JSON.stringify(data)).not.toMatch(/Live Test|example\.com|tailoring/);
  });

  it("releases the slot when the accepted booking is cancelled", async () => {
    const { data: accepted } = await owner.client.from("bookings").select("id, requester_id, start_time").eq("space_id", spaceId).eq("status", "accepted").eq("booking_date", day2).single();
    const requester = accepted!.requester_id === seekerA.id ? seekerA : seekerB;
    const other = requester === seekerA ? seekerB : seekerA;
    const cancel = await requester.client.rpc("cancel_booking", { p_booking_id: accepted!.id, p_reason: "Plans changed" });
    expect(cancel.error).toBeNull();
    const { data: otherPending } = await other.client.from("bookings").select("id").eq("space_id", spaceId).eq("requester_id", other.id).eq("status", "pending").eq("booking_date", day2).gte("start_time", "14:00").single();
    const accept = await owner.client.rpc("decide_booking", { p_booking_id: otherPending!.id, p_decision: "accepted" });
    expect(accept.error).toBeNull();
  });

  it("requires a reason when the owner cancels and shares the address only after acceptance", async () => {
    const { data: accepted } = await owner.client.from("bookings").select("id, requester_id").eq("space_id", spaceId).eq("status", "accepted").eq("booking_date", day2).single();
    const requester = accepted!.requester_id === seekerA.id ? seekerA : seekerB;
    expect((await requester.client.rpc("get_space_location", { p_space_id: spaceId })).data).toHaveLength(1);
    expect((await stranger.client.rpc("get_space_location", { p_space_id: spaceId })).data).toEqual([]);
    const noReason = await owner.client.rpc("cancel_booking", { p_booking_id: accepted!.id });
    expect(noReason.error).not.toBeNull();
    const withReason = await owner.client.rpc("cancel_booking", { p_booking_id: accepted!.id, p_reason: "Emergency repairs" });
    expect(withReason.error).toBeNull();
  });
});
