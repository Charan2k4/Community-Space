/**
 * Helpers for the LIVE integration tests (npm run test:live).
 *
 * These tests talk to the real Supabase project over HTTP exactly like the app:
 * every user acts through the publishable key + their own session, so Auth,
 * PostgREST, Row Level Security, database functions and Storage policies are
 * all exercised for real.
 *
 * Isolation & cleanup:
 *  - Test accounts are created with the admin API (email pre-confirmed, so no
 *    emails are sent) and use the address prefix `cs-live-test-`.
 *  - cleanupTestData() removes ONLY data owned by those accounts (bookings on
 *    their spaces, spaces, photos, organisations, storage files, the accounts).
 *    No other rows are touched. scripts/cleanup-live-test-data.ts does the same
 *    for anything left behind by an interrupted run.
 */
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { formatInTimeZone } from "date-fns-tz";
import type { Database } from "@/types/database.types";
import { EXPECTED_PROJECT_REF, requireEnv } from "../../../scripts/load-env";

export const TEST_EMAIL_PREFIX = "cs-live-test-";
export type Client = SupabaseClient<Database>;

const url = requireEnv("SUPABASE_URL");
if (!url.includes(EXPECTED_PROJECT_REF)) throw new Error(`SUPABASE_URL is not project ${EXPECTED_PROJECT_REF}`);
const publishableKey = requireEnv("SUPABASE_PUBLISHABLE_KEY");
const serviceKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");

const noSession = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

/** Service-role client: ONLY for test setup/cleanup, never for the assertions under test. */
export const admin: Client = createClient<Database>(url, serviceKey, noSession);
/** Anonymous visitor (publishable key, no session). */
export const anon: Client = createClient<Database>(url, publishableKey, noSession);
export const SUPABASE_URL = url;

const runId = randomUUID().slice(0, 8);
let counter = 0;
const createdUserIds = new Set<string>();

export interface TestUser {
  id: string;
  email: string;
  client: Client;
}

export async function createTestUser(
  opts: { role?: "owner" | "organization_representative" | "admin"; name?: string; confirmed?: boolean } = {},
): Promise<TestUser> {
  const email = `${TEST_EMAIL_PREFIX}${runId}-${++counter}@example.com`;
  const password = `Pw-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: opts.confirmed ?? true,
    user_metadata: { full_name: opts.name ?? `Live Test ${counter}`, ...(opts.role ? { signup_role: opts.role } : {}) },
  });
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`);
  createdUserIds.add(data.user.id);

  const client = createClient<Database>(url, publishableKey, noSession);
  if (opts.confirmed ?? true) {
    const { error: signInError } = await client.auth.signInWithPassword({ email, password });
    if (signInError) throw new Error(`sign-in failed: ${signInError.message}`);
  }
  return { id: data.user.id, email, client, ...(opts.confirmed === false ? { password } : {}) } as TestUser & { password?: string };
}

/** A date `days` from today in the space's time zone (yyyy-MM-dd). */
export function localDate(days: number, timeZone = "Asia/Kolkata"): string {
  return formatInTimeZone(new Date(Date.now() + days * 86_400_000), timeZone, "yyyy-MM-dd");
}

export async function createPublishedSpace(owner: TestUser, overrides: Partial<Database["public"]["Tables"]["spaces"]["Insert"]> = {}) {
  const { data, error } = await owner.client
    .from("spaces")
    .insert({
      owner_id: owner.id,
      space_name: `Live Test Hall ${runId}`,
      category: "community_hall",
      description: "Temporary listing created by the automated live test suite.",
      address: "1 Test Street",
      neighbourhood: "Testnagar",
      city: `Livetestpur${runId}`,
      state: "Maharashtra",
      postal_code: "411001",
      capacity: 40,
      suitable_purposes: ["workshop", "skill_development"],
      facilities: ["wifi", "chairs"],
      resources: ["Projector"],
      pricing_type: "free",
      listing_status: "published",
      ...overrides,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`space insert failed: ${error?.message}`);
  return data.id;
}

/** 1×1 transparent PNG. */
export const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

/** Remove everything owned by the given test accounts (and the accounts). */
export async function cleanupUsers(userIds: string[]) {
  if (userIds.length === 0) return;
  const { data: spaces } = await admin.from("spaces").select("id").in("owner_id", userIds);
  const spaceIds = (spaces ?? []).map((s) => s.id);
  if (spaceIds.length) {
    await admin.from("bookings").delete().in("space_id", spaceIds);
    for (const id of spaceIds) {
      const { data: files } = await admin.storage.from("space-photos").list(id);
      if (files?.length) await admin.storage.from("space-photos").remove(files.map((f) => `${id}/${f.name}`));
    }
    await admin.from("spaces").delete().in("id", spaceIds);
  }
  await admin.from("bookings").delete().in("requester_id", userIds);
  for (const id of userIds) {
    const { data: files } = await admin.storage.from("profile-photos").list(id);
    if (files?.length) await admin.storage.from("profile-photos").remove(files.map((f) => `${id}/${f.name}`));
  }
  const { data: orgs } = await admin.from("organizations").select("id").in("created_by", userIds);
  const orgIds = (orgs ?? []).map((o) => o.id);
  if (orgIds.length) {
    const { data: orgSpaces } = await admin.from("spaces").select("id").in("organization_id", orgIds);
    const ids = (orgSpaces ?? []).map((s) => s.id);
    if (ids.length) {
      await admin.from("bookings").delete().in("space_id", ids);
      await admin.from("spaces").delete().in("id", ids);
    }
    await admin.from("organizations").delete().in("id", orgIds);
  }
  for (const id of userIds) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.warn(`[cleanup] could not delete test user ${id}: ${error.message}`);
  }
}

export async function cleanupTestData() {
  const ids = [...createdUserIds];
  createdUserIds.clear();
  await cleanupUsers(ids);
}
