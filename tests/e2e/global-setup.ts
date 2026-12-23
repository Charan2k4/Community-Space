import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { admin, TEST_EMAIL_PREFIX } from "../integration/live/helpers";
import { AUTH_FILE, type E2EUser, type E2EUsers } from "./fixtures";

async function makeUser(runId: string, label: string, name: string, role?: string): Promise<E2EUser> {
  const email = `${TEST_EMAIL_PREFIX}e2e-${runId}-${label}@example.com`;
  const password = `E2e-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // no confirmation email is sent
    user_metadata: { full_name: name, ...(role ? { signup_role: role } : {}) },
  });
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`);
  return { id: data.user.id, email, password };
}

export default async function globalSetup() {
  const runId = randomUUID().slice(0, 8);
  const users: E2EUsers = {
    runId,
    owner: await makeUser(runId, "owner", "Meera Owner", "owner"),
    seeker: await makeUser(runId, "seeker", "Sana Seeker"),
    rep: await makeUser(runId, "rep", "Ritu Representative", "organization_representative"),
    adminUser: await makeUser(runId, "admin", "Anil Admin"),
    newcomer: await makeUser(runId, "newcomer", "Nisha Newcomer"),
  };
  // Admin is granted out-of-band (service role), exactly like scripts/grant-admin.ts.
  const { error } = await admin.from("user_roles").insert({ user_id: users.adminUser.id, role: "admin" });
  if (error) throw new Error(`grant admin failed: ${error.message}`);
  mkdirSync(path.dirname(AUTH_FILE), { recursive: true });
  writeFileSync(AUTH_FILE, JSON.stringify(users, null, 2));
}
