/**
 * npm run db:types:remote
 * Regenerates frontend/src/types/database.types.ts from the LIVE Supabase
 * database (read-only introspection). `git diff` afterwards shows any drift
 * between the migrations in the repo and the hosted schema.
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { EXPECTED_PROJECT_REF, ROOT_DIR, redact, requireEnv } from "./load-env";

const url = requireEnv("SUPABASE_DB_URL");
if (!url.includes(EXPECTED_PROJECT_REF)) {
  console.error(`SUPABASE_DB_URL is not project ${EXPECTED_PROJECT_REF}; refusing.`);
  process.exit(1);
}
const cli = path.join(path.dirname(require.resolve("supabase/package.json")), "dist", "supabase.js");
const out = path.join(ROOT_DIR, "frontend", "src", "types", "database.types.ts");
const r = spawnSync(process.execPath, [cli, "gen", "types", "typescript", `--remote=${url}`, "--schema", "public"], {
  encoding: "utf8",
  maxBuffer: 20 * 1024 * 1024,
});
if (r.status !== 0 || !r.stdout.includes("export type Database")) {
  console.error(redact(r.stderr || "Type generation failed."));
  process.exit(1);
}
writeFileSync(out, r.stdout);
const fmt = spawnSync(process.execPath, [require.resolve("prettier/bin/prettier.cjs"), "--write", out], { encoding: "utf8" });
if (fmt.status !== 0) console.error(fmt.stderr);
console.log(`Wrote ${path.relative(ROOT_DIR, out)} from the live database.`);
