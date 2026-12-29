# Supabase setup

The app uses the existing Supabase project **`ctlsjygyxlhwvszsppht`** (region eu-central-1, PostgreSQL 17). Do not create a new project. Never reset this database.

## Current state (26 Dec 2026)

| Item | State |
| --- | --- |
| Migrations | All 17 applied (`supabase_migrations.schema_migrations`) |
| Tables | 25, all with RLS. Verified by `npm run db:inspect`. |
| Storage buckets | `space-photos` (public, JPG/PNG/WebP), `profile-photos` (public, 2 MB, JPG/PNG/WebP), `verification-evidence` (**private**, 5 MB, JPG/PNG/WebP/PDF), with 13 storage policies |
| `space-photos` size limit | **10 MB in the hosted project, 5 MB in the migrations and the app.** Set it to 5 MB under Storage → `space-photos` → Edit bucket. |
| Auth: email confirmation | **On.** Verified by the live tests. |
| Auth: Site URL, redirect URLs, email templates, SMTP | **Must be set by the project owner** in the dashboard (see below). The Supabase CLI on the development machine isn't logged in, so these can't be changed from code. |

## 1. Credentials

In the Supabase Dashboard:

- **Project Settings → API keys:**
  - The **publishable key** goes into `frontend/.env.local` and `backend/.env.local`.
  - The **secret key** goes into `backend/.env.local` only, as `SUPABASE_SERVICE_ROLE_KEY`.
- **Connect → Session pooler:** copy the URI into `backend/.env.local` as `SUPABASE_DB_URL`, and replace `[YOUR-PASSWORD]` with the database password.

Templates: `frontend/.env.example` and `backend/.env.example`. Never commit `.env.local` files. Never put the secret key or the database password in `frontend/.env.local` or in Vercel.

## 2. Applying migrations

```bash
npm run db:push              # dry run: lists migrations that haven't been applied yet
npm run db:push -- --apply   # applies them
npm run db:inspect           # verify: tables, RLS, policies, grants, buckets
npm run db:types:remote      # regenerate frontend/src/types/database.types.ts from the live schema
```

How `db:push` keeps this safe:

- It checks that `SUPABASE_DB_URL` points at project `ctlsjygyxlhwvszsppht` and that the password isn't the placeholder.
- It runs the Supabase CLI (`supabase db push --workdir backend`) without a shell, and masks credentials in the output.
- It applies only migrations that aren't yet recorded. The migrations create and alter objects; they never drop tables or delete data.
- It never runs `db reset`.

Make a backup before applying migrations to a project with real data: `npm run db:backup` writes one to `.cache/backups` (git-ignored). It contains personal data, so keep it private.

## 3. Auth configuration (dashboard, one-time)

**Authentication → URL Configuration:**

- **Site URL:** `http://localhost:3000` for development, or your production URL once deployed.
- **Redirect URLs:** add `http://localhost:3000/**` and `<production-url>/**`.

**Authentication → Sign In / Providers → Email:**

- Keep **Confirm email** turned **on**.

**Authentication → Email Templates** (recommended, so links work even when opened in a different browser):

| Template | Link |
| --- | --- |
| Confirm signup | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard` |
| Reset password | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` |

The default templates work too. `/auth/confirm` accepts both formats.

**Authentication → Emails → SMTP Settings:**

- Configure a custom SMTP provider before real users sign up. The built-in sender allows only a few emails per hour and is meant for testing.

## 4. The first administrator

Admin can't be chosen at sign-up. After the person has registered and confirmed their email:

```bash
npm run admin:grant -- person@example.org
```

The platform needs at least one administrator: listings are public only after one approves them.

## 5. Things already in the project

- The event trigger **`ensure_rls`** (function `public.rls_auto_enable`) existed before this work. It turns on RLS for any new table in `public`. It is compatible with the migrations and was left unchanged.

## 6. Clean-up of test data

The live and e2e tests create temporary `cs-live-test-…@example.com` accounts and remove them, with all their data, after each run. If a run is interrupted:

```bash
npm run test:live:cleanup
```

This deletes **only** accounts with that prefix and the rows and files they own.
