import { existsSync, rmSync } from "node:fs";
import { cleanupUsers } from "../integration/live/helpers";
import { AUTH_FILE, users } from "./fixtures";

export default async function globalTeardown() {
  if (!existsSync(AUTH_FILE)) return;
  const u = users();
  await cleanupUsers([u.owner.id, u.seeker.id, u.rep.id, u.adminUser.id, ...(u.newcomer ? [u.newcomer.id] : [])]);
  rmSync(AUTH_FILE, { force: true });
}
