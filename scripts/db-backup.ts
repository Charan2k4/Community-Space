/**
 * npm run db:backup
 * Read-only copy of every table in the public schema, written as one JSON file
 * to .cache/backups (git-ignored). Run it before applying migrations: the free
 * Supabase plan has no automatic backups. The file contains personal data, so
 * keep it private and delete it when it is no longer needed. Accounts
 * (auth.users) and uploaded files are not included; see docs/DEPLOYMENT_GUIDE.md.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import { EXPECTED_PROJECT_REF, ROOT_DIR, redact, requireEnv } from "./load-env";

async function main() {
  const url = requireEnv("SUPABASE_DB_URL");
  if (!url.includes(EXPECTED_PROJECT_REF)) throw new Error(`SUPABASE_DB_URL is not project ${EXPECTED_PROJECT_REF}.`);
  const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15_000 });
  await client.connect();
  try {
    // One snapshot, so the tables agree with each other.
    await client.query("begin isolation level repeatable read read only");
    const { rows: tables } = await client.query<{ name: string }>(
      "select tablename as name from pg_tables where schemaname = 'public' order by 1",
    );
    const backup: Record<string, unknown[]> = {};
    for (const { name } of tables) {
      const { rows } = await client.query<{ row: unknown }>(`select to_jsonb(t) as row from public.${client.escapeIdentifier(name)} t`);
      backup[name] = rows.map((r) => r.row);
      console.log(`  ${name}: ${rows.length} row(s)`);
    }
    await client.query("rollback");
    const dir = path.join(ROOT_DIR, ".cache", "backups");
    mkdirSync(dir, { recursive: true });
    const takenAt = new Date().toISOString();
    const file = path.join(dir, `public-${takenAt.replace(/[:.]/g, "-")}.json`);
    writeFileSync(file, JSON.stringify({ project: EXPECTED_PROJECT_REF, takenAt, tables: backup }, null, 1));
    console.log(`\nSaved ${path.relative(ROOT_DIR, file)}`);
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(redact(e instanceof Error ? e.message : String(e)));
  process.exit(1);
});
