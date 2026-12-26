import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { TestDb, addAvailability, createPastBooking, createSpace, notificationTypes, requestBooking } from "./helpers";

let db: TestDb;
let owner: string;
let admin: string;
let seeker: string;
beforeAll(async () => void (db = await TestDb.connect()));
afterAll(() => db.close());
beforeEach(async () => {
  owner = await db.createUser({ signupRole: "owner", fullName: "Olive Owner" });
  seeker = await db.createUser({ fullName: "Sam Seeker" });
  admin = await db.createUser({ fullName: "Ada Admin" });
  await db.grantAdmin(admin);
});

const setStatus = (user: string, id: string, status: string) =>
  db.as(user).query("update public.spaces set listing_status = $2::public.listing_status where id = $1 returning id", [id, status]);
const statusOf = async (id: string) =>
  (await db.admin.query("select listing_status, edited_since_review, approved_at from public.spaces where id = $1", [id])).rows[0];
const review = (user: string, id: string, decision: string, comments: string | null = null) =>
  db.as(user).query("select public.review_listing($1, $2, $3)", [id, decision, comments]);
const visible = async (id: string) => (await db.anon().query("select id from public.spaces where id = $1", [id])).length === 1;

describe("listing approval", () => {
  it("goes draft → submitted → approved, and only then becomes public", async () => {
    const id = await createSpace(db.as(owner), { ownerId: owner, status: "draft" });
    await expect(setStatus(owner, id, "published")).rejects.toThrow(/needs approval/);
    await setStatus(owner, id, "pending_approval");
    expect(await visible(id)).toBe(false);
    expect(await notificationTypes(db, admin)).toContain("listing_submitted");

    for (const user of [owner, seeker]) await expect(review(user, id, "approved")).rejects.toThrow(/Only platform administrators/);
    await expect(db.anon().query("select public.review_listing($1, 'approved')", [id])).rejects.toThrow(/permission denied/);

    await review(admin, id, "approved");
    expect(await visible(id)).toBe(true);
    expect(await notificationTypes(db, owner)).toEqual(["listing_approved"]);
    const log = await db.as(admin).one("select admin_id, admin_name, previous_state, new_state from public.admin_audit_logs where entity_id = $1", [id]);
    expect(log).toMatchObject({ admin_id: admin, admin_name: "Ada Admin", previous_state: { status: "pending_approval" }, new_state: { status: "published" } });
  });

  it("cannot be skipped by inserting a public listing or using moderation-only statuses", async () => {
    const insert = (status: string) =>
      db.as(owner).query(
        `insert into public.spaces (owner_id, space_name, category, description, address, neighbourhood, city, state, postal_code, capacity, listing_status)
         values ($1, 'Sneaky hall', 'classroom', 'Trying to publish without any review.', '1 Some Road', 'Centre', 'Guntur', 'AP', '522001', 10, $2::public.listing_status)`,
        [owner, status],
      );
    await expect(insert("published")).rejects.toThrow(/need approval/);
    await expect(insert("rejected")).rejects.toThrow(/need approval/);
    await expect(insert("pending_approval")).resolves.toBeDefined();
    const id = await createSpace(db.as(owner), { ownerId: owner, status: "draft" });
    await expect(setStatus(owner, id, "rejected")).rejects.toThrow(/cannot set that/);
    await expect(setStatus(owner, id, "archived")).rejects.toThrow(/cannot set that/);
    await expect(db.as(owner).query("update public.spaces set approved_at = now() where id = $1", [id])).rejects.toThrow(/permission denied/);
    await expect(db.as(owner).query("update public.spaces set edited_since_review = false where id = $1", [id])).rejects.toThrow(/permission denied/);
  });

  it("requires a reason to reject or request changes, and lets the provider resubmit", async () => {
    const id = await createSpace(db.as(owner), { ownerId: owner, status: "draft" });
    await setStatus(owner, id, "pending_approval");
    await expect(review(admin, id, "rejected", "  ")).rejects.toThrow(/reason/);
    await review(admin, id, "changes_requested", "Please add the opening hours.");
    expect((await statusOf(id)).listing_status).toBe("changes_requested");
    await setStatus(owner, id, "pending_approval");
    await review(admin, id, "rejected", "This is not a community space.");
    await setStatus(owner, id, "pending_approval");
    const history = await db.as(owner).query("select action, comments from public.listing_reviews where space_id = $1 order by created_at", [id]);
    expect(history.map((h) => h.action)).toEqual(["submitted", "changes_requested", "submitted", "rejected", "submitted"]);
    expect(await db.as(seeker).query("select id from public.listing_reviews where space_id = $1", [id])).toHaveLength(0);
  });

  it("lets a provider pause and resume an approved listing, but not after editing it while paused", async () => {
    const id = await createSpace(db.as(owner), { ownerId: owner });
    await setStatus(owner, id, "unpublished");
    await setStatus(owner, id, "published");
    expect(await visible(id)).toBe(true);
    await setStatus(owner, id, "unpublished");
    await db.as(owner).query("update public.spaces set description = 'A completely different description here.' where id = $1", [id]);
    await expect(setStatus(owner, id, "published")).rejects.toThrow(/changed since it was approved/);
    await setStatus(owner, id, "pending_approval");
    await review(admin, id, "approved");
    expect(await visible(id)).toBe(true);
  });

  it("flags important edits to a public listing for another look, but not capacity or price", async () => {
    const id = await createSpace(db.as(owner), { ownerId: owner });
    await db.as(owner).query("update public.spaces set capacity = 60 where id = $1", [id]);
    expect((await statusOf(id)).edited_since_review).toBe(false);
    await db.as(owner).query("insert into public.space_photos (space_id, storage_path) values ($1, $2)", [id, `${id}/a.jpg`]);
    expect(await statusOf(id)).toMatchObject({ listing_status: "published", edited_since_review: true });
    expect(await notificationTypes(db, admin)).toContain("listing_updated");
    await review(admin, id, "approved");
    expect((await statusOf(id)).edited_since_review).toBe(false);
  });

  it("removes a public listing from view while keeping its bookings", async () => {
    const id = await createSpace(db.as(owner), { ownerId: owner });
    const booking = await createPastBooking(db, { spaceId: id, requesterId: seeker });
    await review(admin, id, "rejected", "Reported as misleading.");
    expect(await visible(id)).toBe(false);
    expect(await db.as(seeker).query("select id from public.bookings where id = $1", [booking])).toHaveLength(1);
  });

  it("stops new listings from using a category or activity an administrator switched off", async () => {
    const existing = await createSpace(db.as(owner), { ownerId: owner, category: "terrace", purposes: ["exhibition"] });
    const set = (user: string, value: object) =>
      db.as(user).query("update public.platform_settings set value = $1 where key = 'taxonomy' returning key", [value]);
    expect(await set(owner, { disabled_categories: ["terrace"], disabled_purposes: [] })).toHaveLength(0);
    await expect(set(admin, { nonsense: true })).rejects.toThrow(/could not be read/);
    await set(admin, { disabled_categories: ["terrace"], disabled_purposes: ["exhibition"] });
    try {
      await expect(createSpace(db.as(owner), { ownerId: owner, category: "terrace" })).rejects.toThrow(/no longer offered/);
      await expect(createSpace(db.as(owner), { ownerId: owner, purposes: ["exhibition"] })).rejects.toThrow(/no longer offered/);
      // Existing listings keep their choice and stay editable.
      await db.as(owner).query("update public.spaces set capacity = 12 where id = $1", [existing]);
    } finally {
      await set(admin, { disabled_categories: [], disabled_purposes: [] });
    }
    const log = await db.as(admin).query("select id from public.admin_audit_logs where action = 'settings.modified'");
    expect(log.length).toBeGreaterThanOrEqual(2);
  });
});

describe("account restrictions", () => {
  const restrict = (user: string, target: string, on: boolean, reason: string | null = "Repeated false listings") =>
    db.as(user).query("select public.set_account_restriction($1, $2, $3)", [target, on, reason]);

  it("blocks every change at database level, hides own listings, and can be lifted", async () => {
    const id = await createSpace(db.as(owner), { ownerId: owner });
    const day = await db.localDate(5);
    await addAvailability(db.as(owner), id, day);
    const booking = await requestBooking(db.as(seeker), { spaceId: id, requesterId: seeker, date: day });

    await expect(restrict(owner, seeker, true)).rejects.toThrow(/Only platform administrators/);
    await restrict(admin, owner, true);
    expect(await visible(id)).toBe(false);
    await expect(createSpace(db.as(owner), { ownerId: owner })).rejects.toThrow(/restricted/);
    await expect(db.as(owner).query("select public.decide_booking($1, 'rejected')", [booking])).rejects.toThrow(/restricted/);
    await expect(db.as(owner).query("select public.add_my_role('organization_representative')")).rejects.toThrow(/restricted/);
    await expect(db.as(owner).query("update public.profiles set full_name = 'X' where id = $1", [owner])).rejects.toThrow(/restricted/);
    await expect(db.as(owner).query("delete from public.account_restrictions")).rejects.toThrow(/permission denied/);
    // Still able to read, and told why.
    expect(await db.as(owner).query("select reason from public.account_restrictions")).toHaveLength(1);
    expect(await db.as(seeker).query("select reason from public.account_restrictions")).toHaveLength(0);

    await restrict(admin, owner, false, null);
    await setStatus(owner, id, "published");
    expect(await visible(id)).toBe(true);
    expect(await notificationTypes(db, owner)).toEqual(expect.arrayContaining(["account_restricted", "account_restored"]));
  });

  it("does not apply to administrators and needs a reason", async () => {
    const other = await db.createUser();
    await db.grantAdmin(other);
    await expect(restrict(admin, other, true)).rejects.toThrow(/Administrator accounts/);
    await expect(restrict(admin, admin, true)).rejects.toThrow(/Administrator accounts/);
    await expect(restrict(admin, owner, true, "")).rejects.toThrow(/reason/);
  });
});

describe("administrator data", () => {
  it("keeps the audit log readable by admins only and unchangeable by everyone", async () => {
    const id = await createSpace(db.as(owner), { ownerId: owner, status: "draft" });
    await setStatus(owner, id, "pending_approval");
    await review(admin, id, "approved");
    expect(await db.as(owner).query("select id from public.admin_audit_logs")).toHaveLength(0);
    await expect(db.anon().query("select id from public.admin_audit_logs")).rejects.toThrow(/permission denied/);
    for (const sql of [
      "update public.admin_audit_logs set action = 'x.y'",
      "delete from public.admin_audit_logs",
      "insert into public.admin_audit_logs (action, entity_type) values ('x.y', 'z')",
    ]) {
      await expect(db.as(admin).query(sql)).rejects.toThrow(/permission denied/);
    }
    await expect(db.admin.query("update public.admin_audit_logs set entity_label = 'x'")).rejects.toThrow(/cannot be changed/);
  });

  it("does not let anyone become an administrator or call internal helpers", async () => {
    const sneaky = await db.createUser({ signupRole: "admin" });
    expect((await db.as(sneaky).query("select role from public.user_roles")).map((r) => r.role)).toEqual(["seeker"]);
    await expect(db.as(sneaky).query("select public.add_my_role('admin')")).rejects.toThrow(/cannot be self-assigned/);
    await expect(db.as(sneaky).query("insert into public.user_roles (user_id, role) values ($1, 'admin')", [sneaky])).rejects.toThrow(/permission denied/);
    await expect(db.as(sneaky).query("select private.notify(array[$1::uuid], 'report_updated', 't', 'm', 'report', null, 'admin')", [owner])).rejects.toThrow(/permission denied/);
    await expect(db.as(sneaky).query("select private.audit('a.b', 'x', null, '')")).rejects.toThrow(/permission denied/);
    for (const fn of ["get_admin_statistics()", "get_admin_monthly_activity()", "admin_search_users()"]) {
      await expect(db.as(sneaky).query(`select * from public.${fn}`)).rejects.toThrow(/Only platform administrators/);
      await expect(db.anon().query(`select * from public.${fn}`)).rejects.toThrow(/permission denied/);
    }
  });

  it("searches users by name and role without wildcard surprises", async () => {
    const tag = `Zed%_${Date.now()}`;
    const u = await db.createUser({ fullName: tag, signupRole: "owner" });
    const search = (q: string, role: string | null = null) => db.as(admin).query("select * from public.admin_search_users($1, $2::public.app_role)", [q, role]);
    expect((await search(tag)).map((r) => r.id)).toEqual([u]);
    expect(await search(tag, "admin")).toHaveLength(0);
    expect(await search("%_%_%nothing")).toHaveLength(0);
  });

  it("reports statistics that match the tables", async () => {
    const before = (await db.as(admin).one("select public.get_admin_statistics() as s")).s as Record<string, number>;
    await createSpace(db.as(owner), { ownerId: owner });
    const draft = await createSpace(db.as(owner), { ownerId: owner, status: "draft" });
    await setStatus(owner, draft, "pending_approval");
    const after = (await db.as(admin).one("select public.get_admin_statistics() as s")).s as Record<string, number>;
    expect(after.listings - before.listings).toBe(2);
    expect(after.pending_listings - before.pending_listings).toBe(1);
    expect(after.approved_listings - before.approved_listings).toBe(1);
    const { rows } = await db.admin.query("select count(*)::int n from public.profiles");
    expect(after.users).toBe(rows[0].n);
    const months = await db.as(admin).query("select * from public.get_admin_monthly_activity(3)");
    expect(months).toHaveLength(3);
    expect(Number(months[2].new_users)).toBeGreaterThan(0);
  });
});

describe("organisation verification", () => {
  it("is requested by organisation admins, decided by platform admins, and lost when the name changes", async () => {
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const org = (await db.as(rep).one("insert into public.organizations (organization_name, organization_type) values ('Helping Hands', 'ngo') returning id")).id;
    const status = async () => (await db.as(rep).one("select verification_status from public.organizations where id = $1", [org])).verification_status;
    const request = () => db.as(rep).query("select public.request_organization_verification($1, 'Registered society no. 12')", [org]);
    await expect(request()).rejects.toThrow(/description and a contact/);
    await db.as(rep).query("update public.organizations set description = 'We run classes.', email = 'hello@example.test' where id = $1", [org]);
    await request();
    expect(await status()).toBe("pending");
    await expect(db.as(rep).query("select public.review_organization($1, 'verified')", [org])).rejects.toThrow(/Only platform administrators/);
    await db.as(admin).query("select public.review_organization($1, 'verified')", [org]);
    expect(await status()).toBe("verified");
    await db.as(rep).query("update public.organizations set description = 'We run more classes.' where id = $1", [org]);
    expect(await status()).toBe("verified");
    await db.as(rep).query("update public.organizations set organization_name = 'Another Name' where id = $1", [org]);
    expect(await status()).toBe("unverified");
    expect(await notificationTypes(db, rep)).toContain("organization_reviewed");
  });
});
