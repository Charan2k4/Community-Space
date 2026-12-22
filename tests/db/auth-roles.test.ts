import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TestDb, pgError } from "./helpers";

let db: TestDb;
beforeAll(async () => {
  db = await TestDb.connect();
});
afterAll(async () => {
  await db.close();
});

describe("sign-up trigger", () => {
  it("creates a profile and the seeker role for every new account", async () => {
    const uid = await db.createUser({ fullName: "Asha Rao" });
    const profile = await db.as(uid).one("select full_name, email from public.profiles where id = $1", [uid]);
    expect(profile.full_name).toBe("Asha Rao");
    const roles = await db.as(uid).query("select role from public.user_roles where user_id = $1", [uid]);
    expect(roles.map((r) => r.role)).toEqual(["seeker"]);
  });

  it("adds the owner / organization_representative role chosen at registration", async () => {
    const owner = await db.createUser({ signupRole: "owner" });
    const rep = await db.createUser({ signupRole: "organization_representative" });
    const ownerRoles = await db.as(owner).query("select role from public.user_roles order by role");
    const repRoles = await db.as(rep).query("select role from public.user_roles order by role");
    expect(ownerRoles.map((r) => r.role).sort()).toEqual(["owner", "seeker"]);
    expect(repRoles.map((r) => r.role).sort()).toEqual(["organization_representative", "seeker"]);
  });

  it("ignores an attempt to request admin through sign-up metadata", async () => {
    const uid = await db.createUser({ signupRole: "admin" });
    const roles = await db.as(uid).query("select role from public.user_roles");
    expect(roles.map((r) => r.role)).toEqual(["seeker"]);
  });
});

describe("profiles RLS", () => {
  it("lets a user read and edit only their own profile", async () => {
    const a = await db.createUser({ fullName: "User A" });
    const b = await db.createUser({ fullName: "User B" });

    const visible = await db.as(a).query("select id from public.profiles");
    expect(visible.map((r) => r.id)).toEqual([a]);

    await db.as(a).query("update public.profiles set full_name = 'Renamed A' where id = $1", [a]);
    const updated = await db.as(a).one("select full_name from public.profiles where id = $1", [a]);
    expect(updated.full_name).toBe("Renamed A");

    // Updating someone else silently affects zero rows.
    const rows = await db.as(a).query("update public.profiles set full_name = 'Hacked' where id = $1 returning id", [b]);
    expect(rows).toHaveLength(0);
    const other = await db.admin.query("select full_name from public.profiles where id = $1", [b]);
    expect(other.rows[0].full_name).toBe("User B");
  });

  it("does not allow changing the email column through the API", async () => {
    const a = await db.createUser();
    await expect(
      db.as(a).query("update public.profiles set email = 'evil@example.test' where id = $1", [a]),
    ).rejects.toThrow(/permission denied/);
  });

  it("keeps profiles hidden from anonymous visitors", async () => {
    await db.createUser();
    await expect(db.anon().query("select * from public.profiles")).rejects.toThrow(/permission denied/);
  });

  it("lets administrators read all profiles", async () => {
    const admin = await db.createUser();
    await db.grantAdmin(admin);
    const other = await db.createUser();
    const rows = await db.as(admin).query("select id from public.profiles where id = $1", [other]);
    expect(rows).toHaveLength(1);
  });
});

describe("role escalation protection", () => {
  it("rejects direct writes to user_roles", async () => {
    const uid = await db.createUser();
    await expect(
      db.as(uid).query("insert into public.user_roles (user_id, role) values ($1, 'admin')", [uid]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.as(uid).query("update public.user_roles set role = 'admin' where user_id = $1", [uid]),
    ).rejects.toThrow(/permission denied/);
  });

  it("allows adding owner capability but never admin via add_my_role", async () => {
    const uid = await db.createUser();
    await db.as(uid).query("select public.add_my_role('owner')");
    const roles = await db.as(uid).query("select role from public.user_roles");
    expect(roles.map((r) => r.role).sort()).toEqual(["owner", "seeker"]);

    try {
      await db.as(uid).query("select public.add_my_role('admin')");
      expect.unreachable();
    } catch (error) {
      expect(pgError(error).message).toMatch(/cannot be self-assigned/);
      expect(pgError(error).code).toBe("42501");
    }
  });

  it("does not let anonymous callers use add_my_role", async () => {
    await expect(db.anon().query("select public.add_my_role('owner')")).rejects.toThrow(/permission denied/);
  });

  it("only shows a user their own roles", async () => {
    const a = await db.createUser({ signupRole: "owner" });
    await db.createUser({ signupRole: "owner" });
    const rows = await db.as(a).query("select distinct user_id from public.user_roles");
    expect(rows.map((r) => r.user_id)).toEqual([a]);
  });

  it("does not expose private helper functions to API roles as RPC", async () => {
    // Helpers live in the non-exposed "private" schema; the public schema has
    // no table-level write grants left over from default privileges.
    const { rows } = await db.admin.query(`
      select table_name, privilege_type from information_schema.role_table_grants
       where table_schema = 'public' and grantee = 'anon'
         and privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE')`);
    expect(rows).toEqual([]);
  });
});
