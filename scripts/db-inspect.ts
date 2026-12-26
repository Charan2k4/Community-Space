/**
 * npm run db:inspect
 * Read-only health report of the Supabase database: applied migrations, tables
 * with RLS status and policy counts, key constraints, API functions, storage
 * buckets and policies, and critical privilege checks. Never changes anything
 * and never prints credentials.
 */
import pg from "pg";
import { EXPECTED_PROJECT_REF, redact, requireEnv } from "./load-env";

const EXPECTED_TABLES = [
  "profiles", "user_roles", "organizations", "organization_members", "spaces", "space_photos",
  "space_women_features", "space_availability", "space_unavailable_periods", "bookings", "favorites", "platform_settings",
  "notifications", "admin_audit_logs", "account_restrictions", "listing_reviews", "verification_checklist_items",
  "verification_requests", "verification_responses", "verification_evidence", "verification_events", "reports", "report_notes",
  "space_enquiries", "organization_reviews",
];

async function main() {
  const url = requireEnv("SUPABASE_DB_URL");
  if (!url.includes(EXPECTED_PROJECT_REF)) throw new Error(`SUPABASE_DB_URL is not project ${EXPECTED_PROJECT_REF}.`);
  const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15_000 });
  await client.connect();
  await client.query("begin read only");
  const q = async <T extends pg.QueryResultRow>(sql: string) => (await client.query<T>(sql)).rows;
  let problems = 0;
  const check = (ok: boolean, label: string) => {
    console.log(`  ${ok ? "✓" : "✗"} ${label}`);
    if (!ok) problems++;
  };

  console.log(`Project ${EXPECTED_PROJECT_REF}\n`);

  const migrations = await q<{ version: string; name: string }>(
    "select version, name from supabase_migrations.schema_migrations order by version",
  ).catch(() => []);
  console.log(`Applied migrations (${migrations.length}):`);
  for (const m of migrations) console.log(`  • ${m.version}_${m.name}`);

  const tables = await q<{ name: string; rls: boolean; policies: number; rows: number }>(`
    select c.relname as name, c.relrowsecurity as rls,
           (select count(*)::int from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies,
           coalesce(s.n_live_tup, 0)::int as rows
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      left join pg_stat_user_tables s on s.relid = c.oid
     where n.nspname = 'public' and c.relkind = 'r' order by 1`);
  console.log(`\nTables in public (${tables.length}):`);
  console.table(tables);
  for (const t of EXPECTED_TABLES) {
    const row = tables.find((x) => x.name === t);
    check(Boolean(row?.rls), `${t} exists with RLS enabled`);
  }

  console.log("\nBooking integrity constraints:");
  const cons = await q<{ conname: string }>(
    "select conname from pg_constraint where conname in ('bookings_no_overlapping_accepted','bookings_no_duplicate_pending','space_availability_no_overlap','spaces_pricing_consistent','women_only_implies_friendly')",
  );
  for (const name of ["bookings_no_overlapping_accepted", "bookings_no_duplicate_pending", "space_availability_no_overlap", "spaces_pricing_consistent", "women_only_implies_friendly"]) {
    check(cons.some((c) => c.conname === name), name);
  }

  const fns = await q<{ name: string; anon: boolean; authenticated: boolean }>(`
    select p.proname as name,
           has_function_privilege('anon', p.oid, 'execute') as anon,
           has_function_privilege('authenticated', p.oid, 'execute') as authenticated
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f' and p.proname <> 'rls_auto_enable' order by 1`);
  console.log(`\nAPI functions in public (${fns.length}):`);
  console.table(fns);

  console.log("Privilege checks:");
  const priv = (await q<Record<string, boolean>>(`select
      has_table_privilege('anon', 'public.bookings', 'select') as anon_bookings,
      has_table_privilege('authenticated', 'public.user_roles', 'insert') as auth_insert_roles,
      has_column_privilege('anon', 'public.spaces', 'address', 'select') as anon_address,
      has_column_privilege('authenticated', 'public.spaces', 'latitude', 'select') as auth_latitude,
      has_column_privilege('anon', 'public.spaces', 'space_name', 'select') as anon_space_name,
      has_table_privilege('authenticated', 'public.bookings', 'update') as auth_update_bookings,
      has_column_privilege('authenticated', 'public.space_women_features', 'verification_status', 'update') as auth_verify_women,
      has_function_privilege('anon', 'public.get_space_location(uuid)', 'execute') as anon_location,
      has_column_privilege('authenticated', 'public.verification_requests', 'reviewed_by', 'select') as auth_reviewer,
      has_table_privilege('authenticated', 'public.verification_requests', 'update') as auth_update_verification,
      has_table_privilege('authenticated', 'public.notifications', 'insert') as auth_insert_notification,
      has_table_privilege('authenticated', 'public.admin_audit_logs', 'insert') or has_table_privilege('service_role', 'public.admin_audit_logs', 'update') as audit_writable,
      has_table_privilege('anon', 'public.reports', 'select') or has_table_privilege('anon', 'public.verification_requests', 'select')
        or has_table_privilege('anon', 'public.notifications', 'select') as anon_private_tables,
      has_function_privilege('anon', 'public.review_listing(uuid,text,text)', 'execute')
        or has_function_privilege('anon', 'public.get_admin_statistics()', 'execute') as anon_admin_functions`))[0];
  check(!priv.anon_bookings, "anonymous visitors cannot read bookings");
  check(!priv.auth_insert_roles, "users cannot insert roles directly (no self-granted admin)");
  check(!priv.anon_address && !priv.auth_latitude, "exact location columns are not readable via the API");
  check(priv.anon_space_name, "public listing columns are readable");
  check(!priv.auth_update_bookings, "bookings change only through decide_booking / cancel_booking");
  check(!priv.auth_verify_women, "providers cannot mark their own women-focused labels as verified");
  check(!priv.anon_location, "get_space_location is not callable anonymously");

  check(!priv.auth_update_verification, "verification requests change only through their functions");
  check(!priv.auth_reviewer, "providers cannot see which administrator reviewed them");
  check(!priv.auth_insert_notification, "notifications are written only by the database");
  check(!priv.audit_writable, "audit records cannot be written or changed through the API");
  check(!priv.anon_private_tables, "anonymous visitors cannot read reports, verification requests or notifications");
  check(!priv.anon_admin_functions, "administrator functions are not callable anonymously");

  const trig = await q<{ tgname: string }>("select tgname from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal");
  check(trig.some((t) => t.tgname === "on_auth_user_created"), "sign-up trigger on auth.users");

  const buckets = await q<{ id: string; public: boolean; file_size_limit: number; allowed_mime_types: string[] }>(
    "select id, public, file_size_limit, allowed_mime_types from storage.buckets order by id",
  );
  console.log("\nStorage buckets:");
  console.table(buckets);
  check(buckets.some((b) => b.id === "space-photos"), "space-photos bucket");
  check(buckets.some((b) => b.id === "profile-photos"), "profile-photos bucket");
  check(buckets.some((b) => b.id === "verification-evidence" && !b.public), "verification-evidence bucket is private");
  const storagePolicies = await q<{ policyname: string; cmd: string }>(
    "select policyname, cmd from pg_policies where schemaname = 'storage' and tablename = 'objects' order by 1",
  );
  console.log(`Storage policies (${storagePolicies.length}):`);
  for (const p of storagePolicies) console.log(`  • ${p.policyname} (${p.cmd})`);

  const settings = await q<{ key: string }>("select key from public.platform_settings");
  check(settings.some((s) => s.key === "affordability"), "platform_settings.affordability seeded");
  check(settings.some((s) => s.key === "taxonomy"), "platform_settings.taxonomy seeded");
  const listings = await q<{ listing_status: string; n: number }>("select listing_status, count(*)::int as n from public.spaces group by 1 order by 1");
  console.log(`\nListings by status: ${listings.map((l) => `${l.listing_status} ${l.n}`).join(", ") || "none"}`);

  await client.query("rollback");
  await client.end();
  console.log(problems ? `\n${problems} problem(s) found.` : "\nAll checks passed.");
  process.exit(problems ? 1 : 0);
}

main().catch((e) => {
  console.error(redact(e instanceof Error ? e.message : String(e)));
  process.exit(1);
});
