/** Loads .env.local (then .env) for maintenance scripts. Never prints values. */
import { config } from "dotenv";
import { existsSync } from "node:fs";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) config({ path: file, quiet: true });
}

export const EXPECTED_PROJECT_REF = "ctlsjygyxlhwvszsppht";

export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`Missing ${name}. Add it to .env.local first.`);
    process.exit(1);
  }
  return value;
}
