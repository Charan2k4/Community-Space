/**
 * Grants the platform administrator role to an existing account.
 *
 *   npm run admin:grant -- someone@example.org
 *   npm run admin:grant -- someone@example.org --revoke
 *
 * Admin can never be obtained through sign-up or the app UI; this script (run
 * by the platform team on their own machine) is the only path besides SQL in
 * the Supabase dashboard. It uses SUPABASE_SERVICE_ROLE_KEY, which stays on
 * the server/CLI side and is never exposed to the browser.
 */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.types";
import { EXPECTED_PROJECT_REF, requireEnv } from "./load-env";

async function main() {
  const email = process.argv.slice(2).find((a) => !a.startsWith("--"))?.trim().toLowerCase();
  const revoke = process.argv.includes("--revoke");
  if (!email || !email.includes("@")) {
    console.error("Usage: npm run admin:grant -- <email> [--revoke]");
    process.exit(1);
  }

  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  if (!url.includes(EXPECTED_PROJECT_REF)) {
    console.error(`NEXT_PUBLIC_SUPABASE_URL is not project ${EXPECTED_PROJECT_REF}; refusing to continue.`);
    process.exit(1);
  }
  const supabase = createClient<Database>(url, requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: profile, error } = await supabase.from("profiles").select("id, full_name, email").ilike("email", email).maybeSingle();
  if (error) throw new Error(error.message);
  if (!profile) {
    console.error("No account with that email. The person must sign up (and confirm their email) first.");
    process.exit(1);
  }

  if (revoke) {
    const { error: e } = await supabase.from("user_roles").delete().eq("user_id", profile.id).eq("role", "admin");
    if (e) throw new Error(e.message);
    console.log(`Admin role removed from ${profile.full_name || profile.email}.`);
    return;
  }
  const { error: e } = await supabase.from("user_roles").upsert({ user_id: profile.id, role: "admin" }, { onConflict: "user_id,role", ignoreDuplicates: true });
  if (e) throw new Error(e.message);
  console.log(`${profile.full_name || profile.email} is now a platform administrator.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
