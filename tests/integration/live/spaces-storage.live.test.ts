import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anon, cleanupTestData, createPublishedSpace, createTestUser, TINY_PNG, SUPABASE_URL, type TestUser } from "./helpers";

let owner: TestUser;
let stranger: TestUser;
let spaceId: string;

beforeAll(async () => {
  owner = await createTestUser({ role: "owner" });
  stranger = await createTestUser({ role: "owner" });
  spaceId = await createPublishedSpace(owner);
});
afterAll(cleanupTestData);

describe("live: space listings", () => {
  it("only lets users with the owner role list personal spaces, and only as themselves", async () => {
    const seeker = await createTestUser();
    await expect(createPublishedSpace(seeker)).rejects.toThrow(/row-level security/);
    await expect(createPublishedSpace(stranger, { owner_id: owner.id })).rejects.toThrow(/row-level security/);
  });

  it("creates the women-features row automatically and lets the owner fill it in", async () => {
    const { error } = await owner.client
      .from("space_women_features")
      .update({ women_friendly: true, washroom_available: true, privacy_features: ["separate_entrance"] })
      .eq("space_id", spaceId);
    expect(error).toBeNull();
    const { data } = await anon.from("space_women_features").select("women_friendly, washroom_available, verification_status").eq("space_id", spaceId).single();
    expect(data).toEqual({ women_friendly: true, washroom_available: true, verification_status: "self_reported" });
    const verify = await owner.client.from("space_women_features").update({ verification_status: "verified" }).eq("space_id", spaceId);
    expect(verify.error).not.toBeNull();
  });

  it("finds the published space through search, including women-focused filters", async () => {
    const { data: city } = await anon.from("spaces").select("city").eq("id", spaceId).single();
    const { data, error } = await anon.rpc("search_spaces", { p_location: city!.city, p_women_friendly: true, p_washroom: true });
    expect(error).toBeNull();
    expect(data!.map((r) => r.id)).toContain(spaceId);
    const { data: none } = await anon.rpc("search_spaces", { p_location: city!.city, p_women_only: true });
    expect(none!.map((r) => r.id)).not.toContain(spaceId);
  });

  it("hides drafts from everyone but their managers", async () => {
    const draft = await createPublishedSpace(owner, { listing_status: "draft", space_name: "Draft Live Room" });
    expect((await anon.from("spaces").select("id").eq("id", draft)).data).toEqual([]);
    expect((await stranger.client.from("spaces").select("id").eq("id", draft)).data).toEqual([]);
    expect((await owner.client.from("spaces").select("id").eq("id", draft)).data).toHaveLength(1);
  });

  it("blocks edits and deletion by non-managers", async () => {
    const upd = await stranger.client.from("spaces").update({ space_name: "Mine now" }).eq("id", spaceId).select("id");
    expect(upd.data ?? []).toHaveLength(0);
    const del = await stranger.client.rpc("delete_space", { p_space_id: spaceId });
    expect(del.error).not.toBeNull();
    const { data } = await anon.from("spaces").select("space_name").eq("id", spaceId).single();
    expect(data!.space_name).not.toBe("Mine now");
  });

  it("keeps the exact address private (column privileges + get_space_location)", async () => {
    const pub = await anon.from("spaces").select("address").eq("id", spaceId);
    expect(pub.error?.message).toMatch(/permission denied/);
    const strangerLoc = await stranger.client.rpc("get_space_location", { p_space_id: spaceId });
    expect(strangerLoc.data).toEqual([]);
    const ownerLoc = await owner.client.rpc("get_space_location", { p_space_id: spaceId });
    expect(ownerLoc.data?.[0]?.address).toBe("1 Test Street");
  });

  it("lets an approved listing be paused and published again, but never published before approval", async () => {
    await owner.client.from("spaces").update({ listing_status: "unpublished" }).eq("id", spaceId);
    expect((await anon.from("spaces").select("id").eq("id", spaceId)).data).toEqual([]);
    expect((await owner.client.from("spaces").update({ listing_status: "published" }).eq("id", spaceId)).error).toBeNull();
    expect((await anon.from("spaces").select("id").eq("id", spaceId)).data).toHaveLength(1);

    const draft = await createPublishedSpace(owner, { listing_status: "draft", space_name: "Not Approved Yet" });
    const publish = await owner.client.from("spaces").update({ listing_status: "published" }).eq("id", draft);
    expect(publish.error?.message).toMatch(/approv/i);
  });
});

describe("live: storage", () => {
  it("lets the owner upload a space photo that is then publicly viewable", async () => {
    const path = `${spaceId}/live-test.png`;
    const up = await owner.client.storage.from("space-photos").upload(path, TINY_PNG, { contentType: "image/png" });
    expect(up.error).toBeNull();
    const row = await owner.client.from("space_photos").insert({ space_id: spaceId, storage_path: path, display_order: 0 }).select("id").single();
    expect(row.error).toBeNull();
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/public/space-photos/${path}`);
    expect(res.status).toBe(200);
  });

  it("refuses uploads into another owner's space folder and wrong file types", async () => {
    const intruder = await stranger.client.storage.from("space-photos").upload(`${spaceId}/intruder.png`, TINY_PNG, { contentType: "image/png" });
    expect(intruder.error).not.toBeNull();
    const wrongType = await owner.client.storage.from("space-photos").upload(`${spaceId}/notes.txt`, Buffer.from("hello"), { contentType: "text/plain" });
    expect(wrongType.error).not.toBeNull();
  });

  it("does not let strangers delete someone else's photo", async () => {
    const { data } = await stranger.client.storage.from("space-photos").remove([`${spaceId}/live-test.png`]);
    expect(data ?? []).toHaveLength(0);
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/public/space-photos/${spaceId}/live-test.png`);
    expect(res.status).toBe(200);
  });

  it("restricts profile photos to the user's own folder", async () => {
    const own = await stranger.client.storage.from("profile-photos").upload(`${stranger.id}/me.png`, TINY_PNG, { contentType: "image/png" });
    expect(own.error).toBeNull();
    const other = await stranger.client.storage.from("profile-photos").upload(`${owner.id}/me.png`, TINY_PNG, { contentType: "image/png" });
    expect(other.error).not.toBeNull();
  });
});
