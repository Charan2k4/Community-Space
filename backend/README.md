# Backend (Supabase)

The backend is a hosted **Supabase** project: PostgreSQL 17, Auth, Storage and the auto-generated REST API (PostgREST). There is no separate application server. Business rules that must never be bypassed are enforced **inside the database**, and the Next.js app in `../frontend` talks to it with the user's own session.

Those rules are:

- Row Level Security
- column privileges
- triggers
- `SECURITY DEFINER` functions

## Layout

```
backend/
  supabase/               Supabase CLI project (run the CLI with --workdir backend)
    config.jsonc          CLI configuration
    migrations/           THE DATABASE: every table, constraint, policy, function,
                          trigger, storage bucket and storage policy, in order
    .temp/                CLI cache (git-ignored)
  .env.example            Template for backend/.env.local (server-side secrets)
  .env.local              Real values. Git-ignored. Never commit it.
```

### Why not `database/`, `policies/`, `functions/`, `storage/`, `seeds/` folders?

The Supabase CLI requires migrations to live in `<workdir>/supabase/migrations`, and it applies them as an ordered, recorded history (`supabase_migrations.schema_migrations`). Keeping a second copy of the policies, functions or storage rules in other folders would mean two sources of truth that drift apart. Each concern is therefore one migration file, named for what it contains:

| Concern | Where it lives |
| --- | --- |
| Schema (tables, enums, constraints, indexes) | `…000100_foundation` to `…000500_availability_and_bookings` |
| Policies (RLS) and grants | `…000600_favorites_rls_and_grants`, `…000900_space_location_privacy` |
| Database functions (RPC) | `…000500` (booking engine), `…000700_discovery_and_listing_functions`, and the December 26 files below |
| Notifications, audit log, account restriction | `20261226000200` |
| Listing approval | `20261226000100`, `…300` |
| Women-focused verification and its private bucket | `20261226000400` |
| Reports and enquiries | `20261226000500` |
| Attendance, impact, statistics, organisation review | `20261226000600` |
| Storage buckets and storage policies | `…000800_storage` |
| Seed data | `platform_settings` defaults in `…000400_spaces`. The project deliberately ships **no demo data**, so the live project only ever holds real users. Tests create and remove their own data. |
| Edge Functions | None are needed. All server logic runs in Next.js Server Actions or in Postgres. |
| Types | Generated into `../frontend/src/types/database.types.ts` (`npm run db:types` or `npm run db:types:remote`) |

Read [`../docs/DATABASE_SCHEMA.md`](../docs/DATABASE_SCHEMA.md) for the design.

## Working with the database

All commands run from the repository root. They read `backend/.env.local`.

```bash
npm run db:verify               # apply every migration to a throwaway local PostgreSQL 17
npm run test:db                 # SQL-level tests on that throwaway database
npm run db:push                 # dry run against the hosted project: lists pending migrations
npm run db:push -- --apply      # apply pending migrations (never resets, never drops)
npm run db:backup               # copy of the hosted data in .cache/backups (contains personal data)
npm run db:inspect              # read-only health report of the hosted project
npm run db:types:remote         # regenerate TypeScript types from the hosted schema
```

`db:push` refuses to run unless `SUPABASE_DB_URL` points at the expected project ref (`ctlsjygyxlhwvszsppht`). It also masks the password in all output.

### Adding a change

1. Create `backend/supabase/migrations/<timestamp>_<name>.sql`, with a timestamp later than the last file.
2. Write **incremental** SQL: `create`, `alter … add`, `create or replace`. Never drop tables or delete data in a migration.
3. Enable RLS and add explicit grants for any new table (see `…000600` for the pattern).
4. Run `npm run db:verify && npm run test:db`, then `npm run db:push` (dry run), then `npm run db:push -- --apply`.
5. Run `npm run db:inspect` and `npm run db:types:remote`, and commit the migration and the types.

## Secrets

| Variable | Used by |
| --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | `npm run admin:grant` and live/e2e test setup and clean-up. It bypasses RLS, so never expose it to the browser, never prefix it with `NEXT_PUBLIC_`, and never add it to Vercel. |
| `SUPABASE_DB_URL` | `db:push`, `db:inspect`, `db:types:remote`. It contains the database password. |

## Things that exist only in the hosted project

- The event trigger `ensure_rls` and function `public.rls_auto_enable()` were in the project before this work. They enable RLS automatically on new tables in `public`. They are compatible with these migrations and were left untouched.
- The Auth settings (Site URL, redirect URLs, email templates, SMTP) are configured in the Supabase dashboard. See [`../docs/SUPABASE_SETUP.md`](../docs/SUPABASE_SETUP.md).
