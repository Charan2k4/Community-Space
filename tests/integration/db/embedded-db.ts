/**
 * Starts a throw-away PostgreSQL 17 cluster (binaries from the embedded-postgres
 * package, data inside .cache/ in the project folder), loads the Supabase shim
 * and applies every migration in backend/supabase/migrations in order.
 *
 * Used by the database test suite (vitest globalSetup) and by `npm run db:verify`.
 */
import EmbeddedPostgres from "embedded-postgres";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const ROOT = path.resolve(__dirname, "..", "..", "..");
export const TEST_DB_PORT = Number(process.env.TEST_DB_PORT ?? 54329);
export const TEST_DB_NAME = "community_space_test";
const DATA_DIR = path.join(ROOT, ".cache", `pg-test-data-${TEST_DB_PORT}`);

export const TEST_DB_URL = `postgresql://postgres:postgres@127.0.0.1:${TEST_DB_PORT}/${TEST_DB_NAME}`;

export function migrationFiles(): string[] {
  const dir = path.join(ROOT, "backend", "supabase", "migrations");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => path.join(dir, f));
}

/** `beforeMigration` lets db:verify plant existing data and prove an upgrade keeps it. */
export async function startTestDatabase(
  beforeMigration?: (fileName: string, client: pg.Client) => Promise<void>,
): Promise<{ stop: () => Promise<void> }> {
  rmSync(DATA_DIR, { recursive: true, force: true });

  const server = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: "postgres",
    password: "postgres",
    port: TEST_DB_PORT,
    persistent: false,
    onLog: () => {},
    onError: (message: unknown) => {
      const text = String(message);
      if (/error|fatal/i.test(text)) console.error("[postgres]", text.trim());
    },
  });

  await server.initialise();
  await server.start();
  await server.createDatabase(TEST_DB_NAME);

  const client = new pg.Client({ connectionString: TEST_DB_URL });
  await client.connect();
  try {
    await client.query("set client_min_messages = warning");
    await client.query(readFileSync(path.join(__dirname, "supabase-shim.sql"), "utf8"));
    for (const file of migrationFiles()) {
      await beforeMigration?.(path.basename(file), client);
      try {
        await client.query(readFileSync(file, "utf8"));
      } catch (error) {
        const e = error as Error & { position?: string; where?: string };
        await client.end().catch(() => {});
        await server.stop().catch(() => {});
        throw new Error(
          `Migration failed: ${path.basename(file)}\n${e.message}` +
            (e.where ? `\nwhere: ${e.where}` : "") +
            (e.position ? `\nposition: ${e.position}` : ""),
        );
      }
    }
  } finally {
    await client.end();
  }

  return {
    stop: async () => {
      await server.stop();
      rmSync(DATA_DIR, { recursive: true, force: true });
    },
  };
}
