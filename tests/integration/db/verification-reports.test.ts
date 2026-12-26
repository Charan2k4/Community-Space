import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { TestDb, addAvailability, createPastBooking, createSpace, notificationTypes, requestBooking } from "./helpers";

let db: TestDb;
let owner: string;
let admin: string;
let seeker: string;
let stranger: string;
let spaceId: string;
beforeAll(async () => void (db = await TestDb.connect()));
afterAll(() => db.close());
beforeEach(async () => {
  owner = await db.createUser({ signupRole: "owner", fullName: "Olive Owner" });
  seeker = await db.createUser({ fullName: "Sam Seeker" });
  stranger = await db.createUser();
  admin = await db.createUser();
  await db.grantAdmin(admin);
  spaceId = await createSpace(db.as(owner), { ownerId: owner });
});

const declare = (sql: string) => db.as(owner).query(`update public.space_women_features set ${sql} where space_id = $1 returning id`, [spaceId]);
const start = async (user = owner, claim = "women_friendly") =>
  (await db.as(user).one<{ id: string }>("select public.start_verification_request($1, $2::public.verification_claim) as id", [spaceId, claim])).id;
const addEvidence = (user: string, request: string, item = "washroom_availability") =>
  db.as(user).query(
    "insert into public.verification_evidence (request_id, item_key, storage_path, file_name, mime_type, size_bytes) values ($1, $2, $3, 'washroom.jpg', 'image/jpeg', 1000)",
    [request, item, `${spaceId}/${request}/${crypto.randomUUID()}.jpg`],
  );
async function answerAll(request: string, claim = "women_friendly") {
  const items = await db.as(owner).query("select key from public.verification_checklist_items where is_active and is_required and (claim is null or claim = $1::public.verification_claim)", [claim]);
  await db.as(owner).query("select public.save_verification_answers($1, $2::jsonb, 'Caretaker on site')", [
    request, JSON.stringify(items.map((i) => ({ item_key: i.key, answer: "yes", details: "Available" }))),
  ]);
}
async function submitted(claim = "women_friendly") {
  await declare(claim === "women_only" ? "women_only = true" : "women_friendly = true");
  const id = await start(owner, claim);
  await answerAll(id, claim);
  await addEvidence(owner, id);
  await db.as(owner).query("select public.submit_verification_request($1)", [id]);
  return id;
}
const decide = (user: string, id: string, decision: string, comments: string | null = null) =>
  db.as(user).query("select public.decide_verification_request($1, $2::public.verification_request_status, $3)", [id, decision, comments]);
const publicStatus = async () =>
  (await db.anon().one("select women_verification_status s from public.search_spaces(p_limit => 50) where id = $1", [spaceId])).s;

describe("women-focused verification", () => {
  it("needs a declared claim, a complete checklist and evidence before it can be submitted", async () => {
    await expect(start()).rejects.toThrow(/First declare/);
    await declare("women_friendly = true");
    await expect(start(stranger)).rejects.toThrow(/not allowed/);
    const id = await start();
    expect(await start()).toBe(id); // one open request per space
    const submit = () => db.as(owner).query("select public.submit_verification_request($1)", [id]);
    await expect(submit()).rejects.toThrow(/Answer these checklist items first: Washroom availability/);
    await answerAll(id);
    await expect(submit()).rejects.toThrow(/Add supporting evidence for: Washroom availability/);
    await addEvidence(owner, id);
    expect(await db.as(admin).query("select id from public.verification_requests where id = $1", [id])).toHaveLength(0); // drafts are private
    await submit();
    expect(await notificationTypes(db, admin)).toContain("verification_submitted");
    expect(await publicStatus()).toBe("self_reported"); // declaring or submitting never verifies
  });

  it("asks the women-only questions only for women-only requests", async () => {
    await declare("women_only = true");
    const id = await start(owner, "women_only");
    await answerAll(id, "women_friendly");
    await addEvidence(owner, id);
    await expect(db.as(owner).query("select public.submit_verification_request($1)", [id])).rejects.toThrow(/Women-only arrangements/);
  });

  it("is approved by an administrator only, records the reviewer, and shows publicly", async () => {
    const id = await submitted();
    await expect(decide(owner, id, "verified")).rejects.toThrow(/Only platform administrators/);
    await expect(db.as(owner).query("update public.space_women_features set verification_status = 'verified' where space_id = $1", [spaceId])).rejects.toThrow(/permission denied/);
    await expect(db.as(owner).query("update public.verification_requests set status = 'verified' where id = $1", [id])).rejects.toThrow(/permission denied/);
    await db.as(admin).query("select public.start_verification_review($1)", [id]);
    await decide(admin, id, "verified");
    expect(await publicStatus()).toBe("verified");
    const { rows } = await db.admin.query("select reviewed_by, decided_at, valid_until from public.verification_requests where id = $1", [id]);
    expect(rows[0].reviewed_by).toBe(admin);
    expect(rows[0].decided_at).not.toBeNull();
    expect(await notificationTypes(db, owner)).toEqual(expect.arrayContaining(["verification_under_review", "verification_approved"]));
    const onlyVerified = await db.anon().query("select id from public.search_spaces(p_verified => true, p_limit => 50)");
    expect(onlyVerified.map((r) => r.id)).toContain(spaceId);
    await expect(decide(admin, id, "rejected", "Second thoughts")).rejects.toThrow(/already been decided/);
  });

  it("ends when the provider changes a verified claim, or when it expires", async () => {
    await decide(admin, await submitted(), "verified");
    await db.admin.query("update public.space_women_features set verified_until = now() - interval '1 day' where space_id = $1", [spaceId]);
    expect(await publicStatus()).toBe("self_reported");
    await db.admin.query("update public.space_women_features set verified_until = now() + interval '1 day' where space_id = $1", [spaceId]);
    expect(await publicStatus()).toBe("verified");
    await declare("women_friendly = true"); // no real change
    expect(await publicStatus()).toBe("verified");
    await declare("washroom_available = true");
    expect(await publicStatus()).toBe("self_reported");
  });

  it("refuses to verify claims that changed after submission", async () => {
    const id = await submitted();
    await declare("childcare_available = true");
    await expect(decide(admin, id, "verified")).rejects.toThrow(/changed the declared features/);
  });

  it("returns for changes with a reason and can be submitted again", async () => {
    const id = await submitted();
    await expect(decide(admin, id, "changes_requested")).rejects.toThrow(/reason/);
    await decide(admin, id, "changes_requested", "Add a clearer washroom photo.");
    await addEvidence(owner, id);
    await db.as(owner).query("select public.submit_verification_request($1)", [id]);
    await decide(admin, id, "rejected", "Evidence shows another building.");
    expect(await publicStatus()).toBe("self_reported");
    const events = await db.as(owner).query("select status from public.verification_events where request_id = $1 order by id", [id]);
    expect(events.map((e) => e.status)).toEqual(["draft", "pending", "changes_requested", "pending", "rejected"]);
  });

  it("keeps an administrator from reviewing a space they manage", async () => {
    const id = await submitted();
    await db.grantAdmin(owner);
    await expect(decide(owner, id, "verified")).rejects.toThrow(/another administrator/);
  });

  it("keeps requests, answers and evidence private", async () => {
    const id = await submitted();
    const path = `${spaceId}/${id}/file.jpg`;
    await db.admin.query("insert into storage.objects (bucket_id, name) values ('verification-evidence', $1)", [path]);
    for (const table of ["verification_requests where id", "verification_responses where request_id", "verification_evidence where request_id", "verification_events where request_id"]) {
      const cols = table.startsWith("verification_requests") ? "id" : "request_id";
      expect(await db.as(stranger).query(`select ${cols} from public.${table} = $1`, [id])).toHaveLength(0);
      expect((await db.as(owner).query(`select ${cols} from public.${table} = $1`, [id])).length).toBeGreaterThan(0);
      await expect(db.anon().query(`select ${cols} from public.${table} = $1`, [id])).rejects.toThrow(/permission denied/);
    }
    const files = (user: string | null) => db.as(user).query("select name from storage.objects where bucket_id = 'verification-evidence' and name = $1", [path]);
    expect(await files(null)).toHaveLength(0);
    expect(await files(stranger)).toHaveLength(0);
    expect(await files(owner)).toHaveLength(1);
    expect(await files(admin)).toHaveLength(1);
    // Once submitted, evidence is frozen.
    await expect(addEvidence(owner, id)).rejects.toThrow(/row-level security/);
    await expect(
      db.as(owner).query("insert into storage.objects (bucket_id, name) values ('verification-evidence', $1)", [`${spaceId}/${id}/late.jpg`]),
    ).rejects.toThrow(/row-level security/);
    await expect(db.as(owner).query("select reviewed_by from public.verification_requests")).rejects.toThrow(/permission denied/);
  });

  it("only lets administrators change the checklist", async () => {
    const change = (u: string) => db.as(u).query("update public.verification_checklist_items set guidance = guidance where key = 'privacy' returning key");
    expect(await change(owner)).toHaveLength(0);
    expect(await change(admin)).toHaveLength(1);
  });
});

describe("reports", () => {
  const report = (user: string, over: { category?: string; space?: string | null; booking?: string | null } = {}) =>
    db.as(user).one<{ id: string }>("select public.submit_report($1::public.report_category, 'The hall is much smaller than described.', $2, $3) as id", [
      over.category ?? "misleading_listing", over.space === undefined ? spaceId : over.space, over.booking ?? null,
    ]);

  it("reach administrators, stay confidential, and come back with a resolution", async () => {
    const { id } = await report(seeker);
    expect(await notificationTypes(db, admin)).toContain("report_submitted");
    for (const user of [owner, stranger]) expect(await db.as(user).query("select id from public.reports where id = $1", [id])).toHaveLength(0);
    await expect(db.anon().query("select id from public.reports")).rejects.toThrow(/permission denied/);

    const update = (user: string, status: string, resolution: string | null, note: string | null = null, provider: string | null = null) =>
      db.as(user).query("select public.update_report($1, $2::public.report_status, $3, $4, $5)", [id, status, resolution, note, provider]);
    await expect(update(owner, "dismissed", "Nothing to see")).rejects.toThrow(/Only platform administrators/);
    await update(admin, "under_review", null, "Compare with the photos");
    await expect(update(admin, "resolved", null)).rejects.toThrow(/Record what was decided/);
    await update(admin, "resolved", "The provider corrected the capacity.", null, "Please correct the capacity.");

    const mine = await db.as(seeker).one("select status, resolution, resolved_at from public.reports where id = $1", [id]);
    expect(mine).toMatchObject({ status: "resolved", resolution: "The provider corrected the capacity." });
    expect(mine.resolved_at).not.toBeNull();
    expect(await db.as(seeker).query("select body from public.report_notes")).toHaveLength(0);
    expect(await db.as(admin).query("select body from public.report_notes where report_id = $1", [id])).toHaveLength(1);
    const messages = await db.as(owner).query("select message from public.notifications where type = 'report_updated'");
    expect(messages).toHaveLength(1);
    expect(messages[0].message).not.toContain("Sam");
  });

  it("only accept listings and bookings the reporter can see", async () => {
    const draft = await createSpace(db.as(owner), { ownerId: owner, status: "draft" });
    await expect(report(seeker, { space: draft })).rejects.toThrow(/Listing not found/);
    const booking = await createPastBooking(db, { spaceId, requesterId: seeker });
    await expect(report(stranger, { booking, category: "booking_problem" })).rejects.toThrow(/Booking not found/);
    await expect(report(seeker, { booking, category: "booking_problem", space: null })).resolves.toBeDefined();
    await expect(report(seeker, { space: null })).rejects.toThrow(/Choose the listing/);
    await expect(report(seeker, { space: null, category: "other" })).resolves.toBeDefined();
  });

  it("are limited to ten a day per person", async () => {
    for (let i = 0; i < 10; i++) await report(stranger);
    await expect(report(stranger)).rejects.toThrow(/many reports today/);
  });
});

describe("notifications", () => {
  it("are created with each booking event for the right people, and are private", async () => {
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const manager = await db.createUser({ email: `mgr-${crypto.randomUUID()}@example.test` });
    const org = (await db.as(rep).one<{ id: string }>("insert into public.organizations (organization_name, organization_type) values ('Org', 'ngo') returning id")).id;
    await db.admin.query("insert into public.organization_members (organization_id, user_id, membership_role) values ($1, $2, 'manager')", [org, manager]);
    const orgSpace = await createSpace(db.as(rep), { ownerId: rep, organizationId: org });
    const day = await db.localDate(6);
    await addAvailability(db.as(rep), orgSpace, day);

    const first = await requestBooking(db.as(seeker), { spaceId: orgSpace, requesterId: seeker, date: day });
    const second = await requestBooking(db.as(seeker), { spaceId: orgSpace, requesterId: seeker, date: day, start: "13:00", end: "14:00" });
    await db.as(manager).query("select public.decide_booking($1, 'accepted', 'See you then')", [first]);
    await db.as(manager).query("select public.decide_booking($1, 'rejected')", [second]);
    await db.as(seeker).query("select public.cancel_booking($1)", [first]);
    expect((await notificationTypes(db, seeker)).sort()).toEqual(["booking_accepted", "booking_rejected", "booking_submitted", "booking_submitted"]);
    for (const user of [rep, manager]) {
      expect((await notificationTypes(db, user)).sort()).toEqual(["booking_cancelled", "booking_requested", "booking_requested"]);
    }
    expect(await notificationTypes(db, stranger)).toEqual([]);

    await db.as(seeker).query("update public.notifications set read_at = now()");
    expect(await db.as(seeker).query("select id from public.notifications where read_at is null")).toHaveLength(0);
    expect((await db.as(rep).query("select id from public.notifications where read_at is null")).length).toBe(3);
    await expect(db.as(seeker).query("update public.notifications set message = 'x'")).rejects.toThrow(/permission denied/);
    await expect(db.as(seeker).query("insert into public.notifications (user_id, type, title, message, entity_type, audience) values ($1, 'booking_accepted', 't', 'm', 'booking', 'requester')", [owner])).rejects.toThrow(/permission denied/);
  });

  it("are not left behind when the event itself fails", async () => {
    const day = await db.localDate(6);
    await addAvailability(db.as(owner), spaceId, day);
    await expect(requestBooking(db.as(seeker), { spaceId, requesterId: seeker, date: day, attendees: 5000 })).rejects.toThrow(/holds up to/);
    expect(await notificationTypes(db, seeker)).toEqual([]);
    expect(await notificationTypes(db, owner)).toEqual([]);
  });
});

describe("enquiries", () => {
  it("travel between the sender and the provider only", async () => {
    const send = (u: string) => db.as(u).one<{ id: string }>("select public.send_enquiry($1, 'Is there a ramp at the entrance?') as id", [spaceId]);
    await expect(send(owner)).rejects.toThrow(/You manage this space/);
    const { id } = await send(seeker);
    expect(await notificationTypes(db, owner)).toEqual(["enquiry_received"]);
    expect(await db.as(stranger).query("select id from public.space_enquiries")).toHaveLength(0);
    expect(await db.as(stranger).query("select * from public.get_enquiry_senders($1)", [[id]])).toHaveLength(0);
    expect(await db.as(owner).query("select full_name from public.get_enquiry_senders($1)", [[id]])).toEqual([{ full_name: "Sam Seeker" }]);
    await expect(db.as(seeker).query("select public.reply_to_enquiry($1, 'Yes')", [id])).rejects.toThrow(/not found/);
    await db.as(owner).query("select public.reply_to_enquiry($1, 'Yes, on the left side.')", [id]);
    expect((await db.as(seeker).one("select reply from public.space_enquiries where id = $1", [id])).reply).toBe("Yes, on the left side.");
    expect(await notificationTypes(db, seeker)).toEqual(["enquiry_answered"]);
  });
});

describe("community impact and the calendar", () => {
  const impact = async () => {
    const row = await db.anon().one("select * from public.get_community_impact()");
    return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, Number(v)]));
  };
  const record = (user: string, id: string, took: boolean, people: number | null, community: boolean) =>
    db.as(user).query("select public.record_booking_outcome($1, $2, $3, $4)", [id, took, people, community]);

  it("counts recorded attendance of finished community programmes, never expected attendance", async () => {
    const before = await impact();
    const community = await createPastBooking(db, { spaceId, requesterId: seeker });
    const privateEvent = await createPastBooking(db, { spaceId, requesterId: seeker, daysAgo: 2 });
    const didNotHappen = await createPastBooking(db, { spaceId, requesterId: seeker, daysAgo: 3 });
    expect((await impact()).people_reached).toBe(before.people_reached);

    await expect(record(stranger, community, true, 18, true)).rejects.toThrow(/not allowed/);
    await expect(record(seeker, community, true, 500, true)).rejects.toThrow(/holds up to 50/);
    await record(seeker, community, true, 18, true);
    await expect(record(seeker, community, true, 40, true)).rejects.toThrow(/already recorded/);
    await record(owner, community, true, 20, true);
    await record(owner, privateEvent, true, 30, false);
    await record(owner, didNotHappen, false, null, true);
    const after = await impact();
    expect(after.programmes_hosted - before.programmes_hosted).toBe(1);
    expect(after.people_reached - before.people_reached).toBe(20);
  });

  it("refuses attendance for bookings that have not finished or were not accepted", async () => {
    const day = await db.localDate(4);
    await addAvailability(db.as(owner), spaceId, day);
    const id = await requestBooking(db.as(seeker), { spaceId, requesterId: seeker, date: day });
    await db.as(owner).query("select public.decide_booking($1, 'accepted')", [id]);
    await expect(record(owner, id, true, 10, true)).rejects.toThrow(/after an accepted booking has finished/);
    const rejected = await createPastBooking(db, { spaceId, requesterId: seeker, status: "rejected" });
    await expect(record(owner, rejected, true, 10, true)).rejects.toThrow(/after an accepted booking has finished/);
  });

  it("shows pending requests without holding the time", async () => {
    const day = await db.localDate(8);
    await addAvailability(db.as(owner), spaceId, day);
    await requestBooking(db.as(seeker), { spaceId, requesterId: seeker, date: day });
    const kinds = async () => (await db.anon().query("select kind from public.get_space_schedule($1, $2, $2)", [spaceId, day])).map((r) => r.kind).sort();
    expect(await kinds()).toEqual(["available", "pending"]);
    const other = await requestBooking(db.as(stranger), { spaceId, requesterId: stranger, date: day });
    await db.as(owner).query("select public.decide_booking($1, 'accepted')", [other]);
    expect(await kinds()).toEqual(["available", "booked", "pending"]);
  });

  it("does not let visitors work out a private street address through search", async () => {
    const search = async (location: string) => (await db.anon().query("select id from public.search_spaces(p_location => $1, p_limit => 50)", [location])).map((r) => r.id);
    expect(await search("12 Test Road")).not.toContain(spaceId);
    expect(await search("5200")).not.toContain(spaceId);
    expect(await search("520 001")).toContain(spaceId);
    expect(await search("benz")).toContain(spaceId);
  });
});

describe("photo clean-up after deleting a listing", () => {
  it("lets the uploader remove files whose listing is gone, and nobody else", async () => {
    const path = `${spaceId}/cover.jpg`;
    await db.admin.query("insert into storage.objects (bucket_id, name, owner_id) values ('space-photos', $1, $2)", [path, owner]);
    expect((await db.as(owner).one("select public.delete_space($1) as r", [spaceId])).r).toBe("deleted");
    const del = (u: string) => db.as(u).query("delete from storage.objects where bucket_id = 'space-photos' and name = $1 returning name", [path]);
    expect(await del(stranger)).toHaveLength(0);
    expect(await del(owner)).toHaveLength(1);
  });
});
