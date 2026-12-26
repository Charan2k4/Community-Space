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

type SpaceInsert = Database["public"]["Tables"]["spaces"]["Insert"];

/** Grants the administrator role the way scripts/grant-admin.ts does: with the service role, never through the app. */
export async function createAdminUser(name = "Live Admin"): Promise<TestUser> {
  const user = await createTestUser({ name });
  const { error } = await admin.from("user_roles").insert({ user_id: user.id, role: "admin" });
  if (error) throw new Error(`grant admin failed: ${error.message}`);
  return user;
}

/**
 * Creates a listing as its owner (so the insert rules are really tested) and
 * then, for setup only, gives it `status` with the service role. Owners cannot
 * publish on their own; the approval flow has its own tests.
 */
export async function createPublishedSpace(owner: TestUser, overrides: Partial<SpaceInsert> = {}) {
  const { listing_status: status = "published", ...columns } = overrides;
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
      ...columns,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`space insert failed: ${error?.message}`);
  if (status !== "draft") {
    const { error: statusError } = await admin.from("spaces").update({ listing_status: status }).eq("id", data.id);
    if (statusError) throw new Error(`space status failed: ${statusError.message}`);
  }
  return data.id;
}

/** 1×1 transparent PNG. */
export const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

/** Every file under a folder of a bucket, including one level of subfolders. */
async function removeFolder(bucket: string, folder: string) {
  const store = admin.storage.from(bucket);
  const { data } = await store.list(folder, { limit: 1000 });
  const files = (data ?? []).filter((f) => f.id).map((f) => `${folder}/${f.name}`);
  for (const sub of (data ?? []).filter((f) => !f.id)) {
    const { data: inner } = await store.list(`${folder}/${sub.name}`, { limit: 1000 });
    files.push(...(inner ?? []).map((f) => `${folder}/${sub.name}/${f.name}`));
  }
  if (files.length) await store.remove(files);
}

const idsOf = (result: { data: { id: string }[] | null; error: { message: string } | null }): string[] => {
  if (result.error) throw new Error(`cleanup lookup failed: ${result.error.message}`);
  return (result.data ?? []).map((r) => r.id);
};
const unique = (ids: string[]) => [...new Set(ids)];

/**
 * Remove everything owned by the given test accounts (and the accounts). Only
 * rows that belong to those accounts, or that are about their spaces,
 * organisations, bookings and reports, are deleted.
 */
export async function cleanupUsers(userIds: string[]) {
  if (userIds.length === 0) return;
  const orgIds = idsOf(await admin.from("organizations").select("id").in("created_by", userIds));
  const [ownSpaces, orgSpaces] = await Promise.all([
    admin.from("spaces").select("id").in("owner_id", userIds),
    admin.from("spaces").select("id").in("organization_id", orgIds),
  ]);
  const spaceIds = unique([...idsOf(ownSpaces), ...idsOf(orgSpaces)]);
  const related = await Promise.all([
    admin.from("bookings").select("id").in("space_id", spaceIds),
    admin.from("bookings").select("id").in("requester_id", userIds),
    admin.from("reports").select("id").in("space_id", spaceIds),
    admin.from("reports").select("id").in("reporter_id", userIds),
    admin.from("verification_requests").select("id").in("space_id", spaceIds),
    admin.from("space_enquiries").select("id").in("space_id", spaceIds),
  ]);
  const [spaceBookings, ownBookings, spaceReports, ownReports, verifications, enquiries] = related.map(idsOf);
  const bookingIds = unique([...spaceBookings, ...ownBookings]);
  const reportIds = unique([...spaceReports, ...ownReports]);

  await Promise.all([
    ...spaceIds.flatMap((id) => [removeFolder("space-photos", id), removeFolder("verification-evidence", id)]),
    ...userIds.map((id) => removeFolder("profile-photos", id)),
  ]);
  if (reportIds.length) await admin.from("reports").delete().in("id", reportIds);
  if (bookingIds.length) await admin.from("bookings").delete().in("id", bookingIds);
  if (spaceIds.length) await admin.from("spaces").delete().in("id", spaceIds);
  if (orgIds.length) await admin.from("organizations").delete().in("id", orgIds);

  // Notifications to real administrators and audit entries about test data.
  const entityIds = unique([...spaceIds, ...bookingIds, ...reportIds, ...verifications, ...enquiries, ...orgIds, ...userIds]);
  for (let i = 0; i < entityIds.length; i += 100) {
    const chunk = entityIds.slice(i, i + 100);
    await admin.from("notifications").delete().in("entity_id", chunk);
    await admin.from("admin_audit_logs").delete().in("entity_id", chunk);
  }
  await admin.from("admin_audit_logs").delete().in("admin_id", userIds);

  await Promise.all(
    userIds.map(async (id) => {
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) console.warn(`[cleanup] could not delete test user ${id}: ${error.message}`);
    }),
  );
}

export async function cleanupTestData() {
  const ids = [...createdUserIds];
  createdUserIds.clear();
  await cleanupUsers(ids);
}
