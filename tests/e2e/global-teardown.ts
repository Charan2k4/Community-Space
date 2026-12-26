import { existsSync, rmSync } from "node:fs";
import { cleanupUsers } from "../integration/live/helpers";
import { AUTH_FILE, users, type E2EUser } from "./fixtures";

export default async function globalTeardown() {
  if (!existsSync(AUTH_FILE)) return;
  const accounts = Object.values(users()).filter((u): u is E2EUser => typeof u === "object");
  await cleanupUsers(accounts.map((u) => u.id));
  rmSync(AUTH_FILE, { force: true });
}
