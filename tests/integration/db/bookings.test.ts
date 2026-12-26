import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { TestDb, Actor, createSpace, addAvailability, requestBooking, pgError } from "./helpers";

let db: TestDb;
let ownerId: string;
let seekerId: string;
let seeker2Id: string;
let spaceId: string;
let day: string;

beforeAll(async () => {
  db = await TestDb.connect();
});
afterAll(async () => {
  await db.close();
});

// Fresh space per test so tests never depend on each other.
beforeEach(async () => {
  ownerId = await db.createUser({ signupRole: "owner", fullName: "Space Owner" });
  seekerId = await db.createUser({ fullName: "Seeker One" });
  seeker2Id = await db.createUser({ fullName: "Seeker Two" });
  spaceId = await createSpace(db.as(ownerId), { ownerId, capacity: 40, resources: ["Projector", "Microphone"] });
  day = await db.localDate(7);
  await addAvailability(db.as(ownerId), spaceId, day, "09:00", "17:00");
});

const owner = () => db.as(ownerId);
const seeker = () => db.as(seekerId);
const seeker2 = () => db.as(seeker2Id);

describe("submitting booking requests", () => {
  it("stores a valid request as pending, visible to the requester and the owner only", async () => {
    const id = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, resources: ["Projector"] });
    expect((await seeker().one("select status from public.bookings where id = $1", [id])).status).toBe("pending");
    expect(await owner().query("select id from public.bookings where id = $1", [id])).toHaveLength(1);
    expect(await seeker2().query("select id from public.bookings where id = $1", [id])).toHaveLength(0);
    await expect(db.anon().query("select id from public.bookings")).rejects.toThrow(/permission denied/);
  });

  it("ignores a client-supplied status and always starts as pending", async () => {
    await expect(
      seeker().query(
        `insert into public.bookings (space_id, requester_id, booking_date, start_time, end_time, purpose,
           activity_description, expected_attendees, status)
         values ($1, $2, $3, '10:00', '11:00', 'meeting', 'Planning meeting for volunteers', 5, 'accepted')`,
        [spaceId, seekerId, day],
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("rejects requests for past dates", async () => {
    const yesterday = await db.localDate(-1);
    await expect(requestBooking(seeker(), { spaceId, requesterId: seekerId, date: yesterday })).rejects.toThrow(/future date/);
  });

  it("rejects invalid time ranges", async () => {
    await expect(
      requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "12:00", end: "11:00" }),
    ).rejects.toThrow(/end time must be after the start time/);
    await expect(
      requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "12:00", end: "12:05" }),
    ).rejects.toThrow(/at least 15 minutes/);
  });

  it("rejects non-positive and over-capacity attendee counts", async () => {
    await expect(requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, attendees: 0 })).rejects.toThrow(
      /expected_attendees/,
    );
    await expect(requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, attendees: 41 })).rejects.toThrow(
      /holds up to 40 people/,
    );
  });

  it("rejects resources the space does not offer", async () => {
    await expect(
      requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, resources: ["Swimming pool"] }),
    ).rejects.toThrow(/resources are not offered/);
  });

  it("rejects times outside availability and inside blocked periods", async () => {
    await expect(
      requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "16:00", end: "18:00" }),
    ).rejects.toThrow(/outside the hours/);
    await expect(
      requestBooking(seeker(), { spaceId, requesterId: seekerId, date: await db.localDate(8) }),
    ).rejects.toThrow(/outside the hours/);

    await owner().query(
      "insert into public.space_unavailable_periods (space_id, unavailable_date, start_time, end_time, reason) values ($1, $2, '13:00', '14:00', 'Cleaning')",
      [spaceId, day],
    );
    await expect(
      requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "12:30", end: "13:30" }),
    ).rejects.toThrow(/marked as unavailable/);
  });

  it("accepts requests spanning adjacent availability slots", async () => {
    const day2 = await db.localDate(9);
    await addAvailability(owner(), spaceId, day2, "09:00", "12:00");
    await addAvailability(owner(), spaceId, day2, "12:00", "15:00");
    await expect(
      requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day2, start: "11:00", end: "13:00" }),
    ).resolves.toBeTruthy();
  });

  it("rejects unpublished spaces, own spaces, impersonation and duplicate pending requests", async () => {
    await expect(requestBooking(owner(), { spaceId, requesterId: ownerId, date: day })).rejects.toThrow(/You manage this space/);
    await expect(requestBooking(seeker(), { spaceId, requesterId: seeker2Id, date: day })).rejects.toThrow(/row-level security/);

    await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day });
    await expect(
      requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "11:00", end: "13:00" }),
    ).rejects.toThrow(/bookings_no_duplicate_pending/);

    await owner().query("update public.spaces set listing_status = 'unpublished' where id = $1", [spaceId]);
    await expect(requestBooking(seeker2(), { spaceId, requesterId: seeker2Id, date: day })).rejects.toThrow();
  });

  it("does not let requesters change status or details directly", async () => {
    const id = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day });
    await expect(seeker().query("update public.bookings set status = 'accepted' where id = $1", [id])).rejects.toThrow(
      /permission denied/,
    );
    await expect(owner().query("update public.bookings set status = 'accepted' where id = $1", [id])).rejects.toThrow(
      /permission denied/,
    );
    await expect(seeker().query("delete from public.bookings where id = $1", [id])).rejects.toThrow(/permission denied/);
  });
});

describe("owner decisions", () => {
  it("accepts and rejects with a response and decision timestamp", async () => {
    const a = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "09:00", end: "10:00" });
    const b = await requestBooking(seeker2(), { spaceId, requesterId: seeker2Id, date: day, start: "11:00", end: "12:00" });

    const accepted = await owner().one("select * from public.decide_booking($1, 'accepted', 'See you there!')", [a]);
    expect(accepted.status).toBe("accepted");
    expect(accepted.owner_response).toBe("See you there!");
    expect(accepted.decision_at).toBeTruthy();
    expect(accepted.decided_by).toBe(ownerId);

    const rejected = await owner().one("select * from public.decide_booking($1, 'rejected', 'Sorry, private event')", [b]);
    expect(rejected.status).toBe("rejected");

    // The requester sees the decision in My Requests.
    const mine = await seeker2().one("select status, owner_response from public.bookings where id = $1", [b]);
    expect(mine).toEqual({ status: "rejected", owner_response: "Sorry, private event" });

    await expect(owner().query("select public.decide_booking($1, 'accepted')", [b])).rejects.toThrow(/already been rejected/);
  });

  it("prevents overlapping accepted bookings", async () => {
    const a = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "10:00", end: "12:00" });
    const b = await requestBooking(seeker2(), { spaceId, requesterId: seeker2Id, date: day, start: "11:00", end: "13:00" });
    await owner().query("select public.decide_booking($1, 'accepted')", [a]);
    await expect(owner().query("select public.decide_booking($1, 'accepted')", [b])).rejects.toThrow(/already been booked/);
    // New requests for the reserved time are refused up front.
    const third = await db.createUser();
    await expect(
      requestBooking(db.as(third), { spaceId, requesterId: third, date: day, start: "11:30", end: "12:30" }),
    ).rejects.toThrow(/already booked/);
    // Back-to-back bookings are fine ([) ranges).
    const c = await requestBooking(db.as(third), { spaceId, requesterId: third, date: day, start: "12:00", end: "13:00" });
    await expect(owner().query("select public.decide_booking($1, 'accepted')", [c])).resolves.toBeDefined();
  });

  it("refuses to accept during a period blocked after the request was made", async () => {
    const id = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day });
    await owner().query("insert into public.space_unavailable_periods (space_id, unavailable_date) values ($1, $2)", [spaceId, day]);
    await expect(owner().query("select public.decide_booking($1, 'accepted')", [id])).rejects.toThrow(/marked as unavailable/);
    // Rejecting is still possible and keeps the slot free.
    await expect(owner().query("select public.decide_booking($1, 'rejected')", [id])).resolves.toBeDefined();
  });

  it("refuses to accept when the space was unpublished or capacity reduced", async () => {
    const id = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, attendees: 35 });
    await owner().query("update public.spaces set capacity = 30 where id = $1", [spaceId]);
    await expect(owner().query("select public.decide_booking($1, 'accepted')", [id])).rejects.toThrow(/capacity of 30/);
    await owner().query("update public.spaces set capacity = 40, listing_status = 'unpublished' where id = $1", [spaceId]);
    await expect(owner().query("select public.decide_booking($1, 'accepted')", [id])).rejects.toThrow(/Publish the listing/);
  });

  it("refuses to accept requests whose time has passed", async () => {
    const id = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day });
    // Simulate the passage of time by moving the request into the past (test-only, triggers bypassed).
    await db.admin.query("set session_replication_role = replica");
    await db.admin.query("update public.bookings set booking_date = booking_date - 30 where id = $1", [id]);
    await db.admin.query("set session_replication_role = origin");
    await expect(owner().query("select public.decide_booking($1, 'accepted')", [id])).rejects.toThrow(/already passed/);
  });

  it("blocks unauthorized decisions", async () => {
    const id = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day });
    const otherOwner = await db.createUser({ signupRole: "owner" });
    for (const actor of [seeker(), seeker2(), db.as(otherOwner)]) {
      try {
        await actor.query("select public.decide_booking($1, 'accepted')", [id]);
        expect.unreachable();
      } catch (error) {
        expect(pgError(error).code).toBe("42501");
      }
    }
    await expect(db.anon().query("select public.decide_booking($1, 'accepted')", [id])).rejects.toThrow(/permission denied/);
    expect((await owner().one("select status from public.bookings where id = $1", [id])).status).toBe("pending");
  });

  it("lets organization managers decide for organization spaces, but not plain members", async () => {
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const org = await db
      .as(rep)
      .one<{ id: string }>("insert into public.organizations (organization_name, organization_type) values ('Shakti Collective', 'ngo') returning id");
    const managerEmail = `mgr-${org.id}@example.test`;
    const memberEmail = `mem-${org.id}@example.test`;
    const manager = await db.createUser({ email: managerEmail });
    const member = await db.createUser({ email: memberEmail });
    await db.as(rep).query("select public.add_organization_member($1, $2, 'manager')", [org.id, managerEmail]);
    await db.as(rep).query("select public.add_organization_member($1, $2, 'member')", [org.id, memberEmail]);

    const orgSpace = await createSpace(db.as(rep), { ownerId: rep, organizationId: org.id });
    await addAvailability(db.as(rep), orgSpace, day);
    const id = await requestBooking(seeker(), { spaceId: orgSpace, requesterId: seekerId, date: day });

    await expect(db.as(member).query("select public.decide_booking($1, 'accepted')", [id])).rejects.toThrow(/not allowed/);
    await expect(db.as(manager).query("select public.decide_booking($1, 'accepted')", [id])).resolves.toBeDefined();
  });
});

describe("concurrency", () => {
  it("lets exactly one of two simultaneous overlapping acceptances succeed", async () => {
    const a = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "10:00", end: "12:00" });
    const b = await requestBooking(seeker2(), { spaceId, requesterId: seeker2Id, date: day, start: "11:00", end: "13:00" });

    const c1 = await db.newClient();
    const c2 = await db.newClient();
    const results = await Promise.allSettled([
      new Actor(c1, ownerId).query("select public.decide_booking($1, 'accepted')", [a]),
      new Actor(c2, ownerId).query("select public.decide_booking($1, 'accepted')", [b]),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failure = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(pgError(failure.reason).message).toMatch(/already been booked/);

    const accepted = await owner().query("select id from public.bookings where space_id = $1 and status = 'accepted'", [spaceId]);
    expect(accepted).toHaveLength(1);
  });

  it("serializes decisions: a second transaction waits, then sees the first acceptance", async () => {
    const a = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "14:00", end: "15:00" });
    const b = await requestBooking(seeker2(), { spaceId, requesterId: seeker2Id, date: day, start: "14:30", end: "15:30" });
    const c1 = await db.newClient();
    const c2 = await db.newClient();
    const claims = JSON.stringify({ sub: ownerId, role: "authenticated" });
    for (const c of [c1, c2]) {
      await c.query("begin");
      await c.query("select set_config('role', 'authenticated', true), set_config('request.jwt.claims', $1, true)", [claims]);
    }
    // Transaction 1 accepts but has not committed yet.
    await c1.query("select public.decide_booking($1, 'accepted')", [a]);
    // Transaction 2 blocks on the space lock...
    let settled = false;
    const second = c2.query("select public.decide_booking($1, 'accepted')", [b]).finally(() => {
      settled = true;
    });
    await new Promise((r) => setTimeout(r, 300));
    expect(settled).toBe(false);
    // ...and fails with a clear message once transaction 1 commits.
    await c1.query("commit");
    await expect(second).rejects.toThrow(/already been booked/);
    await c2.query("rollback");
  });

  it("keeps the exclusion constraint as a final backstop even outside the RPC", async () => {
    const a = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "10:00", end: "12:00" });
    const b = await requestBooking(seeker2(), { spaceId, requesterId: seeker2Id, date: day, start: "11:00", end: "13:00" });
    await db.admin.query("update public.bookings set status = 'accepted' where id = $1", [a]);
    try {
      await db.admin.query("update public.bookings set status = 'accepted' where id = $1", [b]);
      expect.unreachable();
    } catch (error) {
      expect(pgError(error).code).toBe("23P01"); // exclusion_violation
    }
  });
});

describe("cancellation and availability updates", () => {
  it("releases the slot when an accepted booking is cancelled by the requester", async () => {
    const a = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "10:00", end: "12:00" });
    const b = await requestBooking(seeker2(), { spaceId, requesterId: seeker2Id, date: day, start: "10:00", end: "12:00" });
    await owner().query("select public.decide_booking($1, 'accepted')", [a]);
    await expect(owner().query("select public.decide_booking($1, 'accepted')", [b])).rejects.toThrow(/already been booked/);

    const cancelled = await seeker().one("select * from public.cancel_booking($1, 'Event postponed')", [a]);
    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.cancelled_by).toBe(seekerId);

    await expect(owner().query("select public.decide_booking($1, 'accepted')", [b])).resolves.toBeDefined();
  });

  it("applies cancellation permissions", async () => {
    const id = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day });
    await expect(seeker2().query("select public.cancel_booking($1)", [id])).rejects.toThrow(/not allowed/);
    await expect(owner().query("select public.cancel_booking($1, 'no')", [id])).rejects.toThrow(/Use "Reject"/);
    await owner().query("select public.decide_booking($1, 'accepted')", [id]);
    await expect(owner().query("select public.cancel_booking($1)", [id])).rejects.toThrow(/give the requester a reason/);
    await expect(owner().query("select public.cancel_booking($1, 'Water leak in the hall')", [id])).resolves.toBeDefined();
    await expect(seeker().query("select public.cancel_booking($1)", [id])).rejects.toThrow(/Only pending or accepted/);
  });

  it("protects accepted bookings when the owner edits availability or blocks time", async () => {
    const id = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "10:00", end: "11:00" });
    await owner().query("select public.decide_booking($1, 'accepted')", [id]);

    await expect(owner().query("delete from public.space_availability where space_id = $1", [spaceId])).rejects.toThrow(
      /covers an accepted booking/,
    );
    await expect(
      owner().query("update public.space_availability set is_available = false where space_id = $1", [spaceId]),
    ).rejects.toThrow(/covers an accepted booking/);
    await expect(
      owner().query("insert into public.space_unavailable_periods (space_id, unavailable_date) values ($1, $2)", [spaceId, day]),
    ).rejects.toThrow(/overlaps an accepted booking/);

    // Blocking a different time on that day is fine.
    await expect(
      owner().query(
        "insert into public.space_unavailable_periods (space_id, unavailable_date, start_time, end_time) values ($1, $2, '15:00', '16:00')",
        [spaceId, day],
      ),
    ).resolves.toBeDefined();

    // After cancellation the slot can be removed.
    await seeker().query("select public.cancel_booking($1)", [id]);
    await expect(owner().query("delete from public.space_availability where space_id = $1", [spaceId])).resolves.toBeDefined();
  });

  it("rejects overlapping availability slots, inverted times and past availability", async () => {
    await expect(addAvailability(owner(), spaceId, await db.localDate(4), "12:00", "10:00")).rejects.toThrow(/end time must be after/);
    await expect(addAvailability(owner(), spaceId, day, "16:00", "18:00")).rejects.toThrow(/space_availability_no_overlap/);
    await expect(addAvailability(owner(), spaceId, await db.localDate(-2))).rejects.toThrow(/past dates/);
    const stranger = await db.createUser({ signupRole: "owner" });
    await expect(addAvailability(db.as(stranger), spaceId, await db.localDate(3))).rejects.toThrow(/row-level security/);
  });

  it("refuses to delete a listing with upcoming accepted bookings", async () => {
    const id = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day });
    await owner().query("select public.decide_booking($1, 'accepted')", [id]);
    await expect(owner().query("select public.delete_space($1)", [spaceId])).rejects.toThrow(/upcoming accepted bookings/);
  });
});

describe("schedule and privacy", () => {
  it("keeps a booked space visible in the requester's history after it is unpublished", async () => {
    await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day });
    await owner().query("update public.spaces set listing_status = 'unpublished' where id = $1", [spaceId]);
    expect(await seeker().query("select space_name from public.spaces where id = $1", [spaceId])).toHaveLength(1);
    expect(await seeker2().query("select space_name from public.spaces where id = $1", [spaceId])).toHaveLength(0);
  });

  it("publishes booked times without personal details", async () => {
    const id = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "10:00", end: "11:00" });
    await owner().query("select public.decide_booking($1, 'accepted')", [id]);
    const rows = await db.anon().query("select * from public.get_space_schedule($1, $2, $3)", [spaceId, day, day]);
    expect(rows).toEqual([
      { kind: "available", slot_date: day, start_time: "09:00:00", end_time: "17:00:00" },
      { kind: "booked", slot_date: day, start_time: "10:00:00", end_time: "11:00:00" },
    ]);
  });

  it("does not reveal blocked-period reasons to the public", async () => {
    await owner().query(
      "insert into public.space_unavailable_periods (space_id, unavailable_date, start_time, end_time, reason) values ($1, $2, '13:00', '14:00', 'Private family function')",
      [spaceId, day],
    );
    await expect(db.anon().query("select * from public.space_unavailable_periods")).rejects.toThrow(/permission denied/);
    expect(await seeker().query("select * from public.space_unavailable_periods where space_id = $1", [spaceId])).toHaveLength(0);
  });

  it("shares contact details only between booking participants", async () => {
    // Before any request, the owner cannot see the seeker and vice versa.
    expect(await owner().query("select id from public.profiles where id = $1", [seekerId])).toHaveLength(0);
    expect(await seeker().query("select id from public.profiles where id = $1", [ownerId])).toHaveLength(0);

    const id = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day });
    // The owner can now review who is asking.
    expect(await owner().query("select email from public.profiles where id = $1", [seekerId])).toHaveLength(1);
    // The requester sees the owner's contact details only after acceptance.
    expect(await seeker().query("select id from public.profiles where id = $1", [ownerId])).toHaveLength(0);
    await owner().query("select public.decide_booking($1, 'accepted')", [id]);
    expect(await seeker().query("select id from public.profiles where id = $1", [ownerId])).toHaveLength(1);
    // Unrelated users still see nothing.
    expect(await seeker2().query("select id from public.profiles where id in ($1, $2)", [ownerId, seekerId])).toHaveLength(0);

    // Public host info exposes only the name, never contact details.
    const host = await db.anon().one("select * from public.get_space_host($1)", [spaceId]);
    expect(Object.keys(host).sort()).toEqual(["full_name", "member_since", "profile_photo"]);
    expect(host.full_name).toBe("Space Owner");
  });
});

describe("separate spaces, day boundaries and time zones", () => {
  it("lets two spaces be booked for the same hours", async () => {
    const other = await createSpace(owner(), { ownerId, name: "Second Hall" });
    await addAvailability(owner(), other, day);
    const a = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day });
    const b = await requestBooking(seeker(), { spaceId: other, requesterId: seekerId, date: day });
    await owner().query("select public.decide_booking($1, 'accepted')", [a]);
    await expect(owner().query("select public.decide_booking($1, 'accepted')", [b])).resolves.toBeDefined();
  });

  it("leaves every overlapping pending request open: none of them holds the time", async () => {
    const a = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day });
    const b = await requestBooking(seeker2(), { spaceId, requesterId: seeker2Id, date: day });
    // The later request can win; the earlier one is then refused.
    await owner().query("select public.decide_booking($1, 'accepted')", [b]);
    await expect(owner().query("select public.decide_booking($1, 'accepted')", [a])).rejects.toThrow(/already been booked/);
  });

  it("treats midnight as the end of one day and the start of the next", async () => {
    const next = await db.localDate(8);
    await db.admin.query("delete from public.space_availability where space_id = $1", [spaceId]);
    await addAvailability(owner(), spaceId, day, "22:00", "24:00");
    await addAvailability(owner(), spaceId, next, "00:00", "02:00");
    const late = await requestBooking(seeker(), { spaceId, requesterId: seekerId, date: day, start: "22:00", end: "24:00" });
    const early = await requestBooking(seeker2(), { spaceId, requesterId: seeker2Id, date: next, start: "00:00", end: "02:00" });
    await owner().query("select public.decide_booking($1, 'accepted')", [late]);
    await expect(owner().query("select public.decide_booking($1, 'accepted')", [early])).resolves.toBeDefined();
  });

  it("decides what is in the past by the clock of the space, not the server", async () => {
    // Pacific/Kiritimati (UTC+14) and Pacific/Pago_Pago (UTC-11) are never on the same date.
    const dateIn = async (tz: string) =>
      (await db.admin.query<{ d: string }>("select (now() at time zone $1)::date::text as d", [tz])).rows[0].d;
    const [eastToday, westToday] = [await dateIn("Pacific/Kiritimati"), await dateIn("Pacific/Pago_Pago")];
    expect(westToday < eastToday).toBe(true);
    const east = await createSpace(owner(), { ownerId, name: "East Hall" });
    const west = await createSpace(owner(), { ownerId, name: "West Hall" });
    await db.admin.query("update public.spaces set timezone = 'Pacific/Kiritimati' where id = $1", [east]);
    await db.admin.query("update public.spaces set timezone = 'Pacific/Pago_Pago' where id = $1", [west]);
    // "Today" in the west is already over in the east.
    await expect(addAvailability(owner(), east, westToday, "00:00", "24:00")).rejects.toThrow(/past/);
    await addAvailability(owner(), west, westToday, "00:00", "24:00");
    const future = await db.localDate(5);
    await addAvailability(owner(), east, future, "00:00", "24:00");
    await expect(requestBooking(seeker(), { spaceId: east, requesterId: seekerId, date: westToday })).rejects.toThrow(/future date and time/);
    await expect(requestBooking(seeker(), { spaceId: east, requesterId: seekerId, date: future })).resolves.toBeTruthy();
  });
});
