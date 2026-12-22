/**
 * npm run db:verify
 * Applies every migration to a temporary local PostgreSQL 17 instance (no Docker
 * needed) and reports success or the first failing statement. Never touches the
 * remote Supabase project.
 */
import { migrationFiles, startTestDatabase } from "../tests/integration/db/embedded-db";
import path from "node:path";

async function main() {
  console.log(`Verifying ${migrationFiles().length} migrations on a temporary PostgreSQL 17 instance...`);
  const db = await startTestDatabase();
  for (const f of migrationFiles()) console.log(`  ✓ ${path.basename(f)}`);
  await db.stop();
  console.log("All migrations applied cleanly.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
