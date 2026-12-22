# Community Space Bank

A community space-sharing platform. Owners of unused halls, classrooms, meeting rooms and terraces list them. NGOs, women's groups, students and neighbourhood initiatives find them and request them at free, discounted or low-cost rates.

The platform puts women-focused needs first. Search can filter on:

- women-friendly or women-only spaces, and women-led providers
- washrooms, childcare and menstrual hygiene products
- privacy and security features

A curated collection covers NGOs running programmes for women.

This repository covers **Checkpoints 1–5**:

1. Foundation, database and authentication
2. Interface and dashboards
3. Space listing and organisations
4. Discovery, search and women-focused features
5. Availability and the booking engine

See [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md) for the status of each checkpoint.

---

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, TypeScript, Server Components, Server Actions, `proxy.ts`) |
| UI | Tailwind CSS 4, shadcn/ui (Radix), Lucide icons, Sonner toasts |
| Forms and validation | React Hook Form and Zod 4 (the same schemas run in the browser and on the server) |
| Dates | date-fns and date-fns-tz. Times are stored as wall-clock values in each space's time zone. |
| Backend | Supabase: Postgres with Row Level Security, Auth, Storage. Accessed via `@supabase/ssr`. |
| Tests | Vitest. Unit tests, plus database tests against a real PostgreSQL 17 (embedded, no Docker needed). |

## Project structure

```
src/
  app/                  Routes (App Router)
    (site)/             Public pages: home, explore, space details, organisation pages, how it works
    (auth)/             Login, register, forgot/update password
    auth/confirm/       Email-link handler (sign-up confirmation, password reset)
    dashboard/          Signed-in area (requests, favourites, profile, spaces, bookings, organisations)
    admin/              Admin foundation (admins only)
  features/<feature>/   Feature modules: schemas.ts, actions.ts (Server Actions), queries.ts, components/
  components/ui/        shadcn/ui primitives
  components/layout/    Header, footer, navigation
  components/shared/    Reusable building blocks (empty states, status badges, confirm dialogs…)
  lib/                  Supabase clients, auth helpers, formatting, schedule maths, constants
  types/                Generated database types and app type aliases
  proxy.ts              Session refresh and route protection (replaces middleware in Next.js 16)
supabase/
  migrations/           The whole database: tables, constraints, RLS, functions, storage policies
  config.jsonc          Supabase CLI config
scripts/                db:push (apply migrations safely), admin:grant, type generation helpers
tests/db/               Database tests (RLS, booking engine, concurrency, search, storage)
docs/                   DATABASE.md, TESTING.md
```

---

## Setup

### 1. Requirements

- Node.js 20.9 or later (developed on Node 22) and npm
- A Supabase project. This one uses project ref `ctlsjygyxlhwvszsppht`.

### 2. Install

```bash
npm install
```

### 3. Environment variables

The app reads `.env.local`. This file is git-ignored and must **never** be committed. The template is [.env.example](.env.example).

| Variable | Where it is used | Secret? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser and server | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser and server. Every query is still limited by RLS. | No |
| `NEXT_PUBLIC_SITE_URL` | Links in emails (e.g. `http://localhost:3000`, or your Vercel URL) | No |
| `SUPABASE_SERVICE_ROLE_KEY` | Only `npm run admin:grant`. The running app never uses it. | **Yes, never prefix it with `NEXT_PUBLIC_`** |
| `SUPABASE_DB_URL` | Only `npm run db:push` | **Yes** (it contains the database password) |

Next.js serves both the "frontend" and the "backend" from one app. Only variables starting with `NEXT_PUBLIC_` reach the browser, so one `.env.local` is enough.

### 4. Create the database (one-time)

All tables, policies and functions live in `supabase/migrations/`. To apply them:

1. Open the Supabase Dashboard, choose **Connect**, then copy the **Session pooler** URI.
2. Paste it into `.env.local` as `SUPABASE_DB_URL=…` and replace `[YOUR-PASSWORD]` with your database password.
3. Run:

```bash
npm run db:push             # dry run: lists the migrations that would be applied
npm run db:push -- --apply  # applies them (the Supabase CLI asks you to confirm)
```

The script refuses to run if the URL is not for project `ctlsjygyxlhwvszsppht`. The migrations only *create* objects. They never drop tables or delete data. Migrations that have already been applied are skipped.

### 5. Configure Supabase Auth (Dashboard → Authentication)

- **URL Configuration**:
  - Set the **Site URL** to `http://localhost:3000` (later, your production URL).
  - Add the redirect URLs `http://localhost:3000/**` and your production URL followed by `/**`.
- **Email confirmation** stays **on**. New accounts must verify their email.
- *(Recommended)* Under **Email Templates**, make the links use the token-hash format. This makes them work even when opened in a different browser:
  - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard`
  - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`

  The default links also work. `/auth/confirm` supports both formats.
- The built-in email sender is heavily rate-limited (a few emails per hour). For real use, configure custom SMTP under **Authentication → Emails**.

### 6. Run

```bash
npm run dev          # http://localhost:3000
```

### 7. Create the first administrator

Admin access is **never** available through sign-up. After the person has registered and confirmed their email:

```bash
npm run admin:grant -- person@example.org          # grant
npm run admin:grant -- person@example.org --revoke # revoke
```

Or run this in the Supabase SQL editor:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from public.profiles where lower(email) = lower('person@example.org')
on conflict do nothing;
```

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js development server, production build, production server |
| `npm run lint` / `typecheck` | ESLint / TypeScript |
| `npm test` | All tests (unit and database) |
| `npm run test:unit` | Unit tests only (fast) |
| `npm run test:db` | Database tests. Starts a temporary PostgreSQL 17 with all migrations applied. |
| `npm run db:verify` | Applies every migration to a fresh temporary database and reports errors |
| `npm run db:types` | Regenerates `src/types/database.types.ts` from the migrations |
| `npm run db:push` | Applies migrations to the Supabase project (see step 4) |
| `npm run admin:grant` | Grants or revokes the admin role (see step 7) |

The database tests download nothing at run time. PostgreSQL binaries come from the `embedded-postgres` dev dependency, and data is written to `.cache/` (git-ignored). See [docs/TESTING.md](docs/TESTING.md).

---

## Key design decisions

- **Security lives in the database.** Every table has Row Level Security. Privileges for `anon` and `authenticated` are revoked and then granted per table and per column. Sensitive operations run in `SECURITY DEFINER` functions with fixed search paths:
  - accepting or rejecting bookings
  - cancelling bookings
  - managing members
  - deleting spaces

  The UI also checks permissions, but it is never the only check.
- **No double bookings, even under concurrency.** A Postgres exclusion constraint (`bookings_no_overlapping_accepted`) makes overlapping accepted bookings impossible. `decide_booking` locks the space row, so two managers accepting overlapping requests at the same moment are serialised. The second one gets a friendly error.
- **Roles.**
  - Everyone is a *seeker*.
  - *Space owner* and *organisation representative* can be chosen at sign-up or switched on later.
  - *Admin* can only be granted by the platform team.
- **Privacy.**
  - A space's street address, postal code and coordinates are not readable through the public API (column privileges). Only managers, admins and requesters with an accepted booking can get them, via `get_space_location()`. Contact details follow the same rule.
  - The public schedule shows "booked" without saying who booked.
  - Organisation profiles become public only after the organisation publishes a space.
  - No storage bucket for private organisation documents exists yet. It arrives with the verification workflow in a later checkpoint.
- **Women-focused labels are self-reported** until verified. The UI says so (the verification workflow is Checkpoint 6).
- **Time zones.**
  - Availability and bookings are stored as a local date plus wall-clock times in the space's time zone (default `Asia/Kolkata`).
  - "Now" is always computed in that zone, on the server and in the database.

Full details are in [docs/DATABASE.md](docs/DATABASE.md).

## Deployment (Vercel)

1. Import the repository in Vercel.
2. Add the environment variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SITE_URL` (your Vercel URL).
3. In Supabase Auth URL Configuration, set the Site URL to the Vercel URL and add `<vercel-url>/**` to the redirect URLs.
4. Do **not** add `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_DB_URL` to Vercel. The app doesn't need them.
