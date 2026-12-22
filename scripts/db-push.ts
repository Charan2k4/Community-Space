/**
 * Applies the migrations in supabase/migrations to the Supabase project.
 *
 *   npm run db:push            -> dry run: lists the migrations that would run
 *   npm run db:push -- --apply -> applies them (the Supabase CLI asks to confirm)
 *
 * Safety:
 *  - Reads SUPABASE_DB_URL from .env.local (never printed).
 *  - Refuses to run unless the URL belongs to the expected project ref, so the
 *    migrations can't be pushed to some other database by mistake.
 *  - Migrations only create objects (no drops / resets); already-applied
 *    migrations are skipped by the CLI's migration history.
 */
import { spawnSync } from "node:child_process";
import { EXPECTED_PROJECT_REF, requireEnv } from "./load-env";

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
if (parsed.password === "" || parsed.password.includes("[YOUR-PASSWORD]")) {
  console.error("SUPABASE_DB_URL has no database password. Replace [YOUR-PASSWORD] with your database password.");
  process.exit(1);
}

console.log(`Target: project ${EXPECTED_PROJECT_REF} (${parsed.hostname})`);
console.log(apply ? "Applying migrations…\n" : "Dry run: nothing will be changed. Use `npm run db:push -- --apply` to apply.\n");

// Arguments are passed without a shell so the URL never appears in shell history.
const args = ["supabase", "db", "push", `--remote=${dbUrl}`, "--skip-vault"];
if (!apply) args.push("--dry-run");
const result = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", args, { stdio: "inherit", shell: false });
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
