import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anon, cleanupTestData, createPublishedSpace, createTestUser, type TestUser } from "./helpers";

let rep: TestUser;
let colleague: TestUser;
let outsider: TestUser;
let orgId: string;

beforeAll(async () => {
  [rep, colleague, outsider] = await Promise.all([
    createTestUser({ role: "organization_representative" }),
    createTestUser(),
    createTestUser({ role: "organization_representative" }),
  ]);
});
afterAll(cleanupTestData);

describe("live: organisations", () => {
  it("lets a representative create an organisation and become its owner", async () => {
    const { data, error } = await rep.client
      .from("organizations")
      .insert({ organization_name: "Live Test Women's Collective", organization_type: "ngo" })
      .select("id, verification_status")
      .single();
    expect(error).toBeNull();
    expect(data!.verification_status).toBe("unverified");
    orgId = data!.id;
    const { data: members } = await rep.client.from("organization_members").select("user_id, membership_role").eq("organization_id", orgId);
    expect(members).toEqual([{ user_id: rep.id, membership_role: "owner" }]);
  });

  it("keeps the organisation private until it publishes a space", async () => {
    expect((await anon.from("organizations").select("id").eq("id", orgId)).data).toEqual([]);
  });

  it("adds a member as manager, who can then list a space for the organisation", async () => {
    const add = await rep.client.rpc("add_organization_member", { p_organization_id: orgId, p_email: colleague.email, p_role: "manager" });
    expect(add.error).toBeNull();
    // Re-read roles: managers are promoted to organization_representative automatically.
    const { data: roles } = await colleague.client.from("user_roles").select("role").eq("user_id", colleague.id);
    expect(roles!.map((r) => r.role)).toContain("organization_representative");
    const spaceId = await createPublishedSpace(colleague, { organization_id: orgId, space_name: "Collective Training Room" });
    expect(spaceId).toBeTruthy();
    expect((await anon.from("organizations").select("id").eq("id", orgId)).data).toHaveLength(1);
  });

  it("does not let outsiders edit the organisation or add members", async () => {
    const upd = await outsider.client.from("organizations").update({ organization_name: "Taken over" }).eq("id", orgId).select("id");
    expect(upd.data ?? []).toHaveLength(0);
    const add = await outsider.client.rpc("add_organization_member", { p_organization_id: orgId, p_email: outsider.email, p_role: "owner" });
    expect(add.error).not.toBeNull();
    const verify = await rep.client.from("organizations").update({ verification_status: "verified" }).eq("id", orgId).select("verification_status").single();
    expect(verify.data?.verification_status ?? "unverified").toBe("unverified");
  });
});

describe("live: favourites", () => {
  it("saves and removes favourites privately", async () => {
    const owner = await createTestUser({ role: "owner" });
    const spaceId = await createPublishedSpace(owner);
    const add = await outsider.client.from("favorites").insert({ user_id: outsider.id, space_id: spaceId });
    expect(add.error).toBeNull();
    expect((await outsider.client.from("favorites").select("space_id")).data).toEqual([{ space_id: spaceId }]);
    expect((await owner.client.from("favorites").select("id").eq("user_id", outsider.id)).data).toEqual([]);
    const forged = await owner.client.from("favorites").insert({ user_id: outsider.id, space_id: spaceId });
    expect(forged.error).not.toBeNull();
    await outsider.client.from("favorites").delete().eq("space_id", spaceId);
    expect((await outsider.client.from("favorites").select("id")).data).toEqual([]);
  });
});
