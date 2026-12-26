import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TestDb, createSpace } from "./helpers";

let db: TestDb;
beforeAll(async () => {
  db = await TestDb.connect();
});
afterAll(async () => {
  await db.close();
});

async function createOrg(userId: string, name = "Mahila Seva Trust") {
  return db
    .as(userId)
    .one<{ id: string; created_by: string; verification_status: string }>(
      `insert into public.organizations (organization_name, organization_type, email)
       values ($1, 'ngo', 'contact@example.test') returning id, created_by, verification_status`,
      [name],
    );
}

describe("organization creation", () => {
  it("requires the organization_representative capability", async () => {
    const seeker = await db.createUser();
    await expect(createOrg(seeker)).rejects.toThrow(/row-level security/);
  });

  it("makes the creator the owner and forces an unverified status", async () => {
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const org = await createOrg(rep);
    expect(org.created_by).toBe(rep);
    expect(org.verification_status).toBe("unverified");
    const member = await db
      .as(rep)
      .one("select membership_role from public.organization_members where organization_id = $1", [org.id]);
    expect(member.membership_role).toBe("owner");
  });

  it("does not let representatives set verification status themselves", async () => {
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const org = await createOrg(rep);
    await expect(
      db.as(rep).query("update public.organizations set verification_status = 'verified' where id = $1", [org.id]),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("organization visibility and editing", () => {
  it("hides organizations without published listings from non-members", async () => {
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const org = await createOrg(rep);
    const stranger = await db.createUser();
    expect(await db.as(stranger).query("select id from public.organizations where id = $1", [org.id])).toHaveLength(0);
    expect(await db.anon().query("select id from public.organizations where id = $1", [org.id])).toHaveLength(0);

    await createSpace(db.as(rep), { ownerId: rep, organizationId: org.id, status: "published" });
    expect(await db.anon().query("select id from public.organizations where id = $1", [org.id])).toHaveLength(1);
  });

  it("lets only owners/admins edit the organization profile", async () => {
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const org = await createOrg(rep);
    const member = await db.createUser({ email: `member-${org.id}@example.test` });
    await db.as(rep).query("select public.add_organization_member($1, $2, 'member')", [org.id, `member-${org.id}@example.test`]);

    const updatedByMember = await db
      .as(member)
      .query("update public.organizations set description = 'x' where id = $1 returning id", [org.id]);
    expect(updatedByMember).toHaveLength(0);

    const stranger = await db.createUser();
    const updatedByStranger = await db
      .as(stranger)
      .query("update public.organizations set description = 'x' where id = $1 returning id", [org.id]);
    expect(updatedByStranger).toHaveLength(0);

    const updatedByOwner = await db
      .as(rep)
      .query("update public.organizations set description = 'We run skills programmes.' where id = $1 returning id", [org.id]);
    expect(updatedByOwner).toHaveLength(1);
  });
});

describe("membership management", () => {
  it("only organization admins can add members, and the last owner cannot leave", async () => {
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const org = await createOrg(rep);
    const email = `manager-${org.id}@example.test`;
    const manager = await db.createUser({ email });
    const stranger = await db.createUser();

    await expect(
      db.as(stranger).query("select public.add_organization_member($1, $2, 'manager')", [org.id, email]),
    ).rejects.toThrow(/Only organization owners and admins/);

    await db.as(rep).query("select public.add_organization_member($1, $2, 'manager')", [org.id, email]);
    // Managers become organization representatives automatically.
    const roles = await db.as(manager).query("select role from public.user_roles");
    expect(roles.map((r) => r.role)).toContain("organization_representative");

    // A manager cannot promote themselves.
    const membership = await db
      .as(manager)
      .one<{ id: string }>("select id from public.organization_members where user_id = $1 and organization_id = $2", [
        manager,
        org.id,
      ]);
    await expect(
      db.as(manager).query("select public.update_organization_member_role($1, 'owner')", [membership.id]),
    ).rejects.toThrow(/Only organization owners and admins/);

    const ownerMembership = await db
      .as(rep)
      .one<{ id: string }>("select id from public.organization_members where user_id = $1 and organization_id = $2", [
        rep,
        org.id,
      ]);
    await expect(db.as(rep).query("select public.remove_organization_member($1)", [ownerMembership.id])).rejects.toThrow(
      /at least one owner/,
    );

    // Members cannot write the membership table directly.
    await expect(
      db.as(manager).query("update public.organization_members set membership_role = 'owner' where id = $1", [membership.id]),
    ).rejects.toThrow(/permission denied/);
  });

  it("does not show members of other organizations", async () => {
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const org = await createOrg(rep);
    const stranger = await db.createUser();
    const rows = await db.as(stranger).query("select * from public.organization_members where organization_id = $1", [org.id]);
    expect(rows).toHaveLength(0);
  });
});

describe("organization-associated spaces", () => {
  it("lets managers create and edit organization listings; members and strangers cannot", async () => {
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const org = await createOrg(rep);
    const managerEmail = `m-${org.id}@example.test`;
    const memberEmail = `mm-${org.id}@example.test`;
    const manager = await db.createUser({ email: managerEmail });
    const member = await db.createUser({ email: memberEmail, signupRole: "owner" });
    await db.as(rep).query("select public.add_organization_member($1, $2, 'manager')", [org.id, managerEmail]);
    await db.as(rep).query("select public.add_organization_member($1, $2, 'member')", [org.id, memberEmail]);

    const spaceId = await createSpace(db.as(manager), { ownerId: manager, organizationId: org.id, status: "draft" });

    // Plain members cannot create listings for the organization.
    await expect(createSpace(db.as(member), { ownerId: member, organizationId: org.id })).rejects.toThrow(/row-level security/);

    // The organization owner (not the creator of the listing) can manage it.
    const byOwner = await db
      .as(rep)
      .query("update public.spaces set capacity = 80 where id = $1 returning id", [spaceId]);
    expect(byOwner).toHaveLength(1);

    // Members can see the draft but cannot edit it.
    expect(await db.as(member).query("select id from public.spaces where id = $1", [spaceId])).toHaveLength(1);
    expect(
      await db.as(member).query("update public.spaces set capacity = 5 where id = $1 returning id", [spaceId]),
    ).toHaveLength(0);

    // Strangers cannot see or edit it.
    const stranger = await db.createUser({ signupRole: "owner" });
    expect(await db.as(stranger).query("select id from public.spaces where id = $1", [spaceId])).toHaveLength(0);
  });

  it("takes away access to the organization's spaces when a manager is removed", async () => {
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const org = await createOrg(rep);
    const email = `leaver-${org.id}@example.test`;
    const leaver = await db.createUser({ email });
    await db.as(rep).query("select public.add_organization_member($1, $2, 'manager')", [org.id, email]);
    const spaceId = await createSpace(db.as(rep), { ownerId: rep, organizationId: org.id, status: "draft" });
    const edit = () => db.as(leaver).query("update public.spaces set capacity = 70 where id = $1 returning id", [spaceId]);
    expect(await edit()).toHaveLength(1);

    const { id } = await db
      .as(leaver)
      .one<{ id: string }>("select id from public.organization_members where user_id = $1", [leaver]);
    await db.as(rep).query("select public.remove_organization_member($1)", [id]);
    expect(await edit()).toHaveLength(0);
    expect(await db.as(leaver).query("select id from public.spaces where id = $1", [spaceId])).toHaveLength(0);
    expect(await db.as(leaver).query("select id from public.organizations where id = $1", [org.id])).toHaveLength(0);
  });

  it("prevents attaching a personal listing to an organization you do not manage", async () => {
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const org = await createOrg(rep);
    const owner = await db.createUser({ signupRole: "owner" });
    const spaceId = await createSpace(db.as(owner), { ownerId: owner });
    await expect(
      db.as(owner).query("update public.spaces set organization_id = $1 where id = $2", [org.id, spaceId]),
    ).rejects.toThrow(/organization you manage/);
  });
});
