/**
 * Loads environment variables for maintenance scripts and live tests.
 * Server-side secrets come from backend/.env.local; public values may also be
 * read from frontend/.env.local. Values are never printed.
 */
import { config } from "dotenv";
import { existsSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..");
for (const file of ["backend/.env.local", "frontend/.env.local"]) {
  const full = path.join(ROOT, file);
  if (existsSync(full)) config({ path: full, quiet: true });
}
// Accept either name for the project URL / publishable key.
process.env.SUPABASE_URL ??= process.env.NEXT_PUBLIC_SUPABASE_URL;
process.env.SUPABASE_PUBLISHABLE_KEY ??= process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const EXPECTED_PROJECT_REF = "ctlsjygyxlhwvszsppht";
export const ROOT_DIR = ROOT;

export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`Missing ${name}. Add it to backend/.env.local first (see backend/.env.example).`);
    process.exit(1);
  }
  return value;
}

/** Hide credentials if an error message ever contains a connection string. */
export function redact(text: string): string {
  return text.replace(/postgres(ql)?:\/\/[^\s"']+/gi, "postgresql://<redacted>").replace(/sb_secret_[A-Za-z0-9_-]+/g, "sb_secret_<redacted>");
}
