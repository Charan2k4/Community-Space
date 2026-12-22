/**
 * Runs a command against a temporary local PostgreSQL 17 with all migrations
 * applied. The connection URL is exposed as TEST_DB_URL.
 * Usage: tsx scripts/with-test-db.ts <command...>
 */
import { spawnSync } from "node:child_process";
import { startTestDatabase, TEST_DB_URL } from "../tests/integration/db/embedded-db";

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (!cmd) throw new Error("Usage: tsx scripts/with-test-db.ts <command...>");
  const db = await startTestDatabase();
  try {
    const r = spawnSync(cmd, args, { stdio: "inherit", shell: true, env: { ...process.env, TEST_DB_URL } });
    process.exitCode = r.status ?? 1;
  } finally {
    await db.stop();
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
