import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { admin, TEST_EMAIL_PREFIX } from "../integration/live/helpers";
import { AUTH_FILE, type E2EUser, type E2EUsers } from "./fixtures";

/** Creates a confirmed account, trying again (with a new address) when the connection drops. */
async function makeUser(runId: string, label: string, name: string, role?: string, attempt = 1): Promise<E2EUser> {
  const email = `${TEST_EMAIL_PREFIX}e2e-${runId}-${label}-${attempt}@example.com`;
  const password = `E2e-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // no confirmation email is sent
    user_metadata: { full_name: name, ...(role ? { signup_role: role } : {}) },
  });
  if (error && /fetch failed/i.test(error.message) && attempt < 4) return makeUser(runId, label, name, role, attempt + 1);
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`);
  return { id: data.user.id, email, password };
}

export default async function globalSetup() {
  const runId = randomUUID().slice(0, 8);
  const [owner, seeker, rep, adminUser, newcomer, member, restricted, sessionUser, resetUser] = await Promise.all([
    makeUser(runId, "owner", "Meera Owner", "owner"),
    makeUser(runId, "seeker", "Sana Seeker"),
    makeUser(runId, "rep", "Ritu Representative", "organization_representative"),
    makeUser(runId, "admin", "Anil Admin"),
    makeUser(runId, "newcomer", "Nisha Newcomer"),
    makeUser(runId, "member", "Mohan Member"),
    makeUser(runId, "restricted", "Rani Restricted", "owner"),
    makeUser(runId, "session", "Sessa Signout"),
    makeUser(runId, "reset", "Rekha Reset"),
  ]);
  const users: E2EUsers = { runId, owner, seeker, rep, adminUser, newcomer, member, restricted, sessionUser, resetUser };
  mkdirSync(path.dirname(AUTH_FILE), { recursive: true });
  writeFileSync(AUTH_FILE, JSON.stringify(users, null, 2));
  // Admin is granted out-of-band (service role), exactly like scripts/grant-admin.ts.
  const { error } = await admin.from("user_roles").insert({ user_id: users.adminUser.id, role: "admin" });
  if (error) throw new Error(`grant admin failed: ${error.message}`);
}
