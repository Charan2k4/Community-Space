/**
 * npm run db:verify
 * Applies every migration to a temporary local PostgreSQL 17 instance (no Docker
 * needed) and reports success or the first failing statement. It also plants a
 * public listing before the approval workflow is introduced and checks that the
 * upgrade leaves it public. Never touches the remote Supabase project.
 */
import path from "node:path";
import pg from "pg";
import { migrationFiles, startTestDatabase, TEST_DB_URL } from "../tests/integration/db/embedded-db";

const APPROVAL_WORKFLOW = "20261226000100_listing_review_statuses.sql";

async function plantExistingListing(client: pg.Client) {
  const user = await client.query("insert into auth.users (email) values ('existing@example.test') returning id");
  await client.query(
    `insert into public.spaces (owner_id, space_name, category, description, address, neighbourhood, city, state,
       postal_code, capacity, listing_status, updated_at)
     values ($1, 'Existing hall', 'community_hall', 'A hall that was public before the upgrade.', '1 Old Road',
       'Centre', 'Vijayawada', 'Andhra Pradesh', '520001', 40, 'published', '2026-01-01')`,
    [user.rows[0].id],
  );
}

async function checkExistingListing() {
  const client = new pg.Client({ connectionString: TEST_DB_URL });
  await client.connect();
  const { rows } = await client.query(
    `select listing_status, approved_at is not null as approved, edited_since_review,
            (select count(*)::int from public.search_spaces()) as public_results
       from public.spaces where space_name = 'Existing hall'`,
  );
  await client.end();
  const row = rows[0];
  if (row?.listing_status !== "published" || !row.approved || !row.edited_since_review || row.public_results !== 1) {
    throw new Error(`The existing public listing was not preserved: ${JSON.stringify(row)}`);
  }
}

async function main() {
  console.log(`Verifying ${migrationFiles().length} migrations on a temporary PostgreSQL 17 instance...`);
  const db = await startTestDatabase(async (file, client) => {
    if (file === APPROVAL_WORKFLOW) await plantExistingListing(client);
  });
  try {
    for (const f of migrationFiles()) console.log(`  ✓ ${path.basename(f)}`);
    await checkExistingListing();
  } finally {
    await db.stop();
  }
  console.log("All migrations applied cleanly; an existing public listing stayed public.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
