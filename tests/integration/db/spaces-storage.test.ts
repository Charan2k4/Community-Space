import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TestDb, createSpace, requestBooking, addAvailability } from "./helpers";

let db: TestDb;
beforeAll(async () => {
  db = await TestDb.connect();
});
afterAll(async () => {
  await db.close();
});

describe("space listings", () => {
  it("requires the owner capability to create a personal listing", async () => {
    const seeker = await db.createUser();
    await expect(createSpace(db.as(seeker), { ownerId: seeker })).rejects.toThrow(/row-level security/);
    const owner = await db.createUser({ signupRole: "owner" });
    await expect(createSpace(db.as(owner), { ownerId: owner })).resolves.toBeTruthy();
  });

  it("cannot create a listing on behalf of someone else", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const other = await db.createUser({ signupRole: "owner" });
    await expect(createSpace(db.as(owner), { ownerId: other })).rejects.toThrow(/row-level security/);
  });

  it("shows drafts only to their managers and published listings to everyone", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const draft = await createSpace(db.as(owner), { ownerId: owner, status: "draft" });
    const published = await createSpace(db.as(owner), { ownerId: owner, status: "published" });
    const stranger = await db.createUser();

    const anonRows = await db.anon().query("select id from public.spaces where id = any($1)", [[draft, published]]);
    expect(anonRows.map((r) => r.id)).toEqual([published]);
    const strangerRows = await db.as(stranger).query("select id from public.spaces where id = any($1)", [[draft, published]]);
    expect(strangerRows.map((r) => r.id)).toEqual([published]);
    const ownerRows = await db.as(owner).query("select id from public.spaces where id = any($1)", [[draft, published]]);
    expect(ownerRows).toHaveLength(2);
  });

  it("blocks unauthorized modification and deletion", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const spaceId = await createSpace(db.as(owner), { ownerId: owner });
    const attacker = await db.createUser({ signupRole: "owner" });

    const updated = await db.as(attacker).query("update public.spaces set space_name = 'Mine now' where id = $1 returning id", [spaceId]);
    expect(updated).toHaveLength(0);
    await expect(db.as(attacker).query("delete from public.spaces where id = $1", [spaceId])).rejects.toThrow(/permission denied/);
    await expect(db.as(attacker).query("select public.delete_space($1)", [spaceId])).rejects.toThrow(/not allowed/);
    await expect(db.as(owner).query("update public.spaces set owner_id = $1 where id = $2", [attacker, spaceId])).rejects.toThrow(
      /permission denied/,
    );
  });

  it("enforces consistent pricing", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    await expect(createSpace(db.as(owner), { ownerId: owner, pricingType: "paid", price: null, unit: null })).rejects.toThrow(
      /spaces_pricing_consistent/,
    );
    const free = await createSpace(db.as(owner), { ownerId: owner, pricingType: "free", price: 500, unit: "hour" });
    const row = await db.as(owner).one("select price_amount, pricing_unit from public.spaces where id = $1", [free]);
    expect(row.price_amount).toBeNull();
    expect(row.pricing_unit).toBeNull();
  });

  it("deletes a listing without bookings, but archives one with booking history", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const seeker = await db.createUser();
    const empty = await createSpace(db.as(owner), { ownerId: owner });
    const withHistory = await createSpace(db.as(owner), { ownerId: owner });
    await addAvailability(db.as(owner), withHistory, await db.localDate(5));
    const bookingId = await requestBooking(db.as(seeker), {
      spaceId: withHistory,
      requesterId: seeker,
      date: await db.localDate(5),
    });

    expect((await db.as(owner).one("select public.delete_space($1) as r", [empty])).r).toBe("deleted");
    expect((await db.as(owner).one("select public.delete_space($1) as r", [withHistory])).r).toBe("archived");

    const booking = await db.as(seeker).one("select status, cancellation_reason from public.bookings where id = $1", [bookingId]);
    expect(booking.status).toBe("cancelled");
    expect(booking.cancellation_reason).toMatch(/removed/);
    const space = await db.as(owner).one("select listing_status from public.spaces where id = $1", [withHistory]);
    expect(space.listing_status).toBe("archived");
  });
});

describe("women-focused features", () => {
  it("creates a features row automatically and lets the owner update it", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const spaceId = await createSpace(db.as(owner), { ownerId: owner });
    const updated = await db.as(owner).one(
      `update public.space_women_features
          set women_only = true, washroom_available = true,
              privacy_features = '{private_room,private_room}', security_features = '{cctv}'
        where space_id = $1 returning women_friendly, women_only, privacy_features, verification_status`,
      [spaceId],
    );
    expect(updated.women_only).toBe(true);
    expect(updated.women_friendly).toBe(true); // women-only implies women-friendly
    expect(updated.privacy_features).toBe("{private_room}");
    expect(updated.verification_status).toBe("self_reported");
  });

  it("never lets a provider mark their own labels as verified", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const spaceId = await createSpace(db.as(owner), { ownerId: owner });
    await expect(
      db.as(owner).query("update public.space_women_features set verification_status = 'verified' where space_id = $1", [spaceId]),
    ).rejects.toThrow(/permission denied/);
  });

  it("returns a verified record to self-reported when the provider changes its claims", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const spaceId = await createSpace(db.as(owner), { ownerId: owner });
    await db.admin.query("update public.space_women_features set verification_status = 'verified' where space_id = $1", [spaceId]);
    const row = await db
      .as(owner)
      .one("update public.space_women_features set childcare_available = true where space_id = $1 returning verification_status", [
        spaceId,
      ]);
    expect(row.verification_status).toBe("self_reported");
  });
});

describe("photos and storage policies", () => {
  it("only accepts photo rows inside the space's folder, from its managers", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const spaceId = await createSpace(db.as(owner), { ownerId: owner });
    const other = await createSpace(db.as(owner), { ownerId: owner });
    await expect(
      db.as(owner).query("insert into public.space_photos (space_id, storage_path) values ($1, $2)", [spaceId, `${other}/x.jpg`]),
    ).rejects.toThrow(/must start with the space id/);

    await db.as(owner).query("insert into public.space_photos (space_id, storage_path) values ($1, $2)", [spaceId, `${spaceId}/a.jpg`]);
    const attacker = await db.createUser({ signupRole: "owner" });
    await expect(
      db.as(attacker).query("insert into public.space_photos (space_id, storage_path) values ($1, $2)", [spaceId, `${spaceId}/b.jpg`]),
    ).rejects.toThrow(/row-level security/);
    const deleted = await db.as(attacker).query("delete from public.space_photos where space_id = $1 returning id", [spaceId]);
    expect(deleted).toHaveLength(0);
  });

  it("limits uploads in space-photos to the listing's managers", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const spaceId = await createSpace(db.as(owner), { ownerId: owner, status: "draft" });
    const attacker = await db.createUser({ signupRole: "owner" });
    const insertObject = (uid: string | null, name: string) =>
      db.as(uid).query("insert into storage.objects (bucket_id, name, owner) values ('space-photos', $1, $2)", [name, uid]);

    await expect(insertObject(owner, `${spaceId}/photo.jpg`)).resolves.toBeDefined();
    await expect(insertObject(attacker, `${spaceId}/evil.jpg`)).rejects.toThrow(/row-level security/);
    await expect(insertObject(null, `${spaceId}/anon.jpg`)).rejects.toThrow(/row-level security/);
    await expect(insertObject(owner, `not-a-uuid/photo.jpg`)).rejects.toThrow(/row-level security/);

    const removed = await db
      .as(attacker)
      .query("delete from storage.objects where bucket_id = 'space-photos' and name = $1 returning id", [`${spaceId}/photo.jpg`]);
    expect(removed).toHaveLength(0);

    // Draft listing photos are not listable by others.
    const listed = await db.anon().query("select name from storage.objects where bucket_id = 'space-photos' and name like $1", [`${spaceId}/%`]);
    expect(listed).toHaveLength(0);
  });

  it("limits profile photo uploads to the user's own folder", async () => {
    const a = await db.createUser();
    const b = await db.createUser();
    await expect(
      db.as(a).query("insert into storage.objects (bucket_id, name) values ('profile-photos', $1)", [`${a}/me.png`]),
    ).resolves.toBeDefined();
    await expect(
      db.as(a).query("insert into storage.objects (bucket_id, name) values ('profile-photos', $1)", [`${b}/fake.png`]),
    ).rejects.toThrow(/row-level security/);
  });

  it("creates the expected buckets with size and type limits", async () => {
    const { rows } = await db.admin.query("select id, public, file_size_limit, allowed_mime_types from storage.buckets order by id");
    expect(rows.map((r) => r.id)).toEqual(["profile-photos", "space-photos", "verification-evidence"]);
    expect(rows.filter((r) => r.public).map((r) => r.id)).not.toContain("verification-evidence");
    expect(rows.find((r) => r.id === "space-photos")?.file_size_limit).toBe("5242880");
  });
});

describe("favourites", () => {
  it("are private to each user and only for visible spaces", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const published = await createSpace(db.as(owner), { ownerId: owner });
    const draft = await createSpace(db.as(owner), { ownerId: owner, status: "draft" });
    const a = await db.createUser();
    const b = await db.createUser();

    await db.as(a).query("insert into public.favorites (user_id, space_id) values ($1, $2)", [a, published]);
    await expect(
      db.as(a).query("insert into public.favorites (user_id, space_id) values ($1, $2)", [a, draft]),
    ).rejects.toThrow(/row-level security/);
    await expect(
      db.as(b).query("insert into public.favorites (user_id, space_id) values ($1, $2)", [a, published]),
    ).rejects.toThrow(/row-level security/);

    expect(await db.as(b).query("select * from public.favorites")).toHaveLength(0);
    expect(await db.as(a).query("select * from public.favorites")).toHaveLength(1);
    const removedByB = await db.as(b).query("delete from public.favorites where user_id = $1 returning id", [a]);
    expect(removedByB).toHaveLength(0);
    await db.as(a).query("delete from public.favorites where space_id = $1", [published]);
    expect(await db.as(a).query("select * from public.favorites")).toHaveLength(0);
  });
});

describe("location privacy", () => {
  it("hides the street address and coordinates from the public API", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const spaceId = await createSpace(db.as(owner), { ownerId: owner });
    const stranger = await db.createUser();

    // Public listing fields stay readable…
    expect(await db.anon().query("select space_name, neighbourhood, city from public.spaces where id = $1", [spaceId])).toHaveLength(1);
    // …but the exact location columns are not granted, even to the owner, via plain selects.
    for (const actor of [db.anon(), db.as(stranger), db.as(owner)]) {
      await expect(actor.query("select address from public.spaces where id = $1", [spaceId])).rejects.toThrow(/permission denied/);
      await expect(actor.query("select * from public.spaces where id = $1", [spaceId])).rejects.toThrow(/permission denied/);
    }
  });

  it("reveals the location only to managers, admins and requesters with an accepted booking", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const spaceId = await createSpace(db.as(owner), { ownerId: owner });
    const day = await db.localDate(5);
    await addAvailability(db.as(owner), spaceId, day);
    const seeker = await db.createUser();
    const other = await db.createUser();
    const admin = await db.createUser();
    await db.grantAdmin(admin);
    const location = (actor: ReturnType<TestDb["as"]>) => actor.query("select * from public.get_space_location($1)", [spaceId]);

    await expect(db.anon().query("select * from public.get_space_location($1)", [spaceId])).rejects.toThrow(/permission denied/);
    expect(await location(db.as(owner))).toEqual([{ address: "12 Test Road", postal_code: "520001", latitude: null, longitude: null }]);
    expect(await location(db.as(admin))).toHaveLength(1);
    expect(await location(db.as(other))).toHaveLength(0);

    const bookingId = await requestBooking(db.as(seeker), { spaceId, requesterId: seeker, date: day });
    expect(await location(db.as(seeker))).toHaveLength(0); // pending is not enough
    await db.as(owner).query("select public.decide_booking($1, 'accepted')", [bookingId]);
    expect(await location(db.as(seeker))).toHaveLength(1);
    expect(await location(db.as(other))).toHaveLength(0);
  });

  it("still lets managers update the address", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const spaceId = await createSpace(db.as(owner), { ownerId: owner });
    const updated = await db.as(owner).query("update public.spaces set address = '99 New Street' where id = $1 returning id", [spaceId]);
    expect(updated).toHaveLength(1);
    const [row] = await db.as(owner).query("select address from public.get_space_location($1)", [spaceId]);
    expect(row.address).toBe("99 New Street");
  });
});

describe("time zone of a space", () => {
  it("accepts the time zones the database knows", async () => {
    // Every Region/City name (the quick check). The other names use the full list itself, so a few are enough.
    const refused = await db.admin.query(
      "select name from pg_catalog.pg_timezone_names where name ~ '^[A-Z][A-Za-z]+/[^0-9+]+$' and not private.is_known_timezone(name)",
    );
    expect(refused.rows ?? refused).toEqual([]);
    for (const name of ["UTC", "Etc/GMT+5"]) {
      const result = await db.admin.query("select private.is_known_timezone($1) as known", [name]);
      expect((result.rows ?? result)[0], name).toEqual({ known: true });
    }
  });

  it("refuses names that do not exist, including invented offsets", async () => {
    for (const name of ["Asia/Nowhere", "Foo/Bar", "Foo/Bar+3", "FOO+3", "IST-5:30", "asia/kolkata", "", " Asia/Kolkata"]) {
      const result = await db.admin.query("select private.is_known_timezone($1) as known", [name]);
      expect((result.rows ?? result)[0], name).toEqual({ known: false });
    }
  });

  it("is checked when a space is created and when the time zone changes", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const spaceId = await createSpace(db.as(owner), { ownerId: owner });
    await expect(db.as(owner).query("update public.spaces set timezone = 'Asia/Nowhere' where id = $1", [spaceId])).rejects.toThrow(/Unknown time zone/);
    expect(await db.as(owner).query("update public.spaces set timezone = 'Asia/Dubai' where id = $1 returning timezone", [spaceId])).toEqual([{ timezone: "Asia/Dubai" }]);
  });

  it("cannot be called through the API", async () => {
    await expect(db.anon().query("select private.is_known_timezone('UTC')")).rejects.toThrow(/permission denied/);
  });
});
