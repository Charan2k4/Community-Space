import { afterAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { admin, anon, cleanupTestData, createTestUser, SUPABASE_URL } from "./helpers";
import { requireEnv } from "../../../scripts/load-env";

afterAll(cleanupTestData);

describe("live: authentication & roles", () => {
  it("requires email confirmation for new sign-ups (project setting)", async () => {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: requireEnv("SUPABASE_PUBLISHABLE_KEY") } });
    const settings = (await res.json()) as { mailer_autoconfirm: boolean; external: { email: boolean } };
    expect(settings.external.email).toBe(true);
    expect(settings.mailer_autoconfirm).toBe(false);
  });

  it("does not let an unconfirmed account sign in", async () => {
    const u = (await createTestUser({ confirmed: false })) as Awaited<ReturnType<typeof createTestUser>> & { password: string };
    const client = createClient(SUPABASE_URL, requireEnv("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false } });
    const { error } = await client.auth.signInWithPassword({ email: u.email, password: u.password });
    expect(error?.code).toBe("email_not_confirmed");
  });

  it("creates a profile and roles at sign-up, honouring the chosen provider role", async () => {
    const owner = await createTestUser({ role: "owner", name: "Asha Owner" });
    const { data: profile } = await owner.client.from("profiles").select("id, full_name, email").eq("id", owner.id).single();
    expect(profile).toMatchObject({ id: owner.id, full_name: "Asha Owner", email: owner.email });
    const { data: roles } = await owner.client.from("user_roles").select("role").eq("user_id", owner.id);
    expect(roles!.map((r) => r.role).sort()).toEqual(["owner", "seeker"]);
  });

  it("never grants admin through sign-up metadata", async () => {
    const sneaky = await createTestUser({ role: "admin" });
    const { data: roles } = await sneaky.client.from("user_roles").select("role").eq("user_id", sneaky.id);
    expect(roles!.map((r) => r.role)).toEqual(["seeker"]);
  });

  it("blocks self-escalation to admin through the API", async () => {
    const user = await createTestUser();
    const insert = await user.client.from("user_roles").insert({ user_id: user.id, role: "admin" });
    expect(insert.error).not.toBeNull();
    const rpc = await user.client.rpc("add_my_role", { p_role: "admin" });
    expect(rpc.error).not.toBeNull();
    const ok = await user.client.rpc("add_my_role", { p_role: "owner" });
    expect(ok.error).toBeNull();
    const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", user.id);
    expect(roles!.map((r) => r.role).sort()).toEqual(["owner", "seeker"]);
  });

  it("keeps profiles private: anonymous visitors and strangers see nothing", async () => {
    const a = await createTestUser();
    const b = await createTestUser();
    const anonRead = await anon.from("profiles").select("id").eq("id", a.id);
    expect(anonRead.data ?? []).toHaveLength(0);
    const strangerRead = await b.client.from("profiles").select("email, phone").eq("id", a.id);
    expect(strangerRead.data).toEqual([]);
    const tamper = await b.client.from("profiles").update({ full_name: "Hacked" }).eq("id", a.id).select("id");
    expect(tamper.data ?? []).toHaveLength(0);
  });

  it("signs out and loses access", async () => {
    const u = await createTestUser();
    await u.client.auth.signOut();
    const { data } = await u.client.from("user_roles").select("role");
    expect(data ?? []).toHaveLength(0);
  });
});
