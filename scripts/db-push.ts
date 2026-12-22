/**
 * Applies the migrations in backend/supabase/migrations to the Supabase project.
 *
 *   npm run db:push            -> dry run: lists the migrations that would run
 *   npm run db:push -- --apply -> applies them
 *
 * Safety:
 *  - Reads SUPABASE_DB_URL from backend/.env.local (never printed).
 *  - Refuses to run unless the URL belongs to the expected project ref, so the
 *    migrations can't be pushed to some other database by mistake.
 *  - Migrations only create objects (no drops / resets); already-applied
 *    migrations are skipped thanks to the CLI's migration history table.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { EXPECTED_PROJECT_REF, ROOT_DIR, redact, requireEnv } from "./load-env";

const dbUrl = requireEnv("SUPABASE_DB_URL");
const apply = process.argv.includes("--apply");

let parsed: URL;
try {
  parsed = new URL(dbUrl);
} catch {
  console.error("SUPABASE_DB_URL is not a valid postgresql:// URL.");
  process.exit(1);
}
if (!/^postgres(ql)?:$/.test(parsed.protocol)) {
  console.error("SUPABASE_DB_URL must start with postgresql://");
  process.exit(1);
}
if (!dbUrl.includes(EXPECTED_PROJECT_REF)) {
  console.error(
    `Refusing to continue: SUPABASE_DB_URL does not belong to project "${EXPECTED_PROJECT_REF}".\n` +
      "Copy the Session pooler URI from Supabase Dashboard -> Connect for the correct project.",
  );
  process.exit(1);
}
if (parsed.password === "" || /\[|YOUR-PASSWORD/i.test(parsed.password)) {
  console.error("SUPABASE_DB_URL has no database password. Replace [YOUR-PASSWORD] with your database password.");
  process.exit(1);
}

console.log(`Target: project ${EXPECTED_PROJECT_REF} (${parsed.hostname})`);
console.log(apply ? "Applying migrations…\n" : "Dry run: nothing will be changed. Use `npm run db:push -- --apply` to apply.\n");

// Run the CLI's JS entry point with Node directly: no shell is involved, so the
// URL (and password) is never parsed by cmd/bash or stored in shell history.
// --yes answers the CLI's confirmation prompt; the explicit --apply flag is the
// human confirmation.
const cli = path.join(path.dirname(require.resolve("supabase/package.json")), "dist", "supabase.js");
const args = [cli, "db", "push", `--remote=${dbUrl}`, "--workdir", path.join(ROOT_DIR, "backend"), "--skip-vault"];
args.push(apply ? "--yes" : "--dry-run");
const result = spawnSync(process.execPath, args, { stdio: ["inherit", "pipe", "pipe"], encoding: "utf8" });
process.stdout.write(redact(result.stdout ?? ""));
process.stderr.write(redact(result.stderr ?? ""));
if (result.error) console.error(redact(result.error.message));
process.exit(result.status ?? 1);
