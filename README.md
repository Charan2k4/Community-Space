# Community Space Bank

A community space-sharing platform. People with unused halls, classrooms, meeting rooms and terraces list them. NGOs, women's groups, students and neighbourhood initiatives find them and request them at free, discounted or low-cost rates.

The platform puts women-focused needs first. Search can filter on:

- women-friendly or women-only spaces, and women-led providers
- washrooms, childcare and menstrual hygiene products
- privacy and security features

A curated collection covers NGOs running programmes for women.

This repository covers **Checkpoints 1–8**:

1. Foundation, database and authentication
2. Interface and dashboards
3. Space listing and organisations
4. Discovery, search and women-focused features
5. Availability and the booking engine
6. Women-focused verification, reports and notifications
7. Administration: approvals, moderation, analytics, audit log
8. Testing, security review and deployment preparation

The database is live on the project's Supabase instance. The website is **not deployed yet**: see the [deployment guide](docs/DEPLOYMENT_GUIDE.md). Automated tests cover every checkpoint, including tests against the real hosted project. See [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md) for the status of each item.

---

## Repository layout

```
frontend/              Next.js 16 application: pages, UI, Server Actions, data access
  src/app/             Routes: (site) public pages, (auth), auth/confirm, dashboard/*, admin, api/v1
  src/features/        One folder per feature: schemas, actions, queries, components
  src/components/      ui/ (shadcn primitives), layout/, common/ (shared building blocks)
  src/lib/             Supabase clients, auth helpers, formatting, schedule maths, constants
  src/schemas/         Shared Zod schemas
  src/types/           Generated database types and app type aliases
  src/styles/          Global CSS (Tailwind 4 theme)
  .env.example         Browser-safe variables only
backend/               Supabase project: the whole database as SQL migrations
  supabase/migrations/ Tables, constraints, RLS, functions, triggers, storage buckets and policies
  supabase/config.jsonc
  .env.example         Server-only secrets (service-role key, database URL)
  README.md            How the backend folder is organised
tests/
  unit/                Pure logic and validation (Vitest)
  integration/db/      SQL-level tests on a temporary PostgreSQL 17 (no Docker)
  integration/live/    Tests against the real Supabase project (Auth, PostgREST, RLS, Storage)
  e2e/                 Playwright browser tests against the production build
scripts/               db:push, db:inspect, admin:grant, type generation, test clean-up, backup, smoke test
docs/                  Full documentation (see below)
```

The root `package.json` is an npm workspace. It holds tooling (tests, scripts, Supabase CLI), and `frontend/` is the only workspace. See [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) for why the backend lives inside `backend/supabase/` and has no separate server.

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, TypeScript, Server Components, Server Actions, `proxy.ts`) |
| UI | Tailwind CSS 4, shadcn/ui (Radix), Lucide icons, Sonner toasts |
| Forms and validation | React Hook Form and Zod 4. The same schemas run in the browser and on the server. |
| Dates | date-fns and date-fns-tz. Times are wall-clock values in each space's time zone. |
| Backend | Supabase: PostgreSQL 17 with Row Level Security, Auth, Storage. Accessed via `@supabase/ssr`. |
| Tests | Vitest (unit, database, live) and Playwright (browser) |

## Quick start

```bash
npm install
cp frontend/.env.example frontend/.env.local   # then fill in the public values
cp backend/.env.example backend/.env.local     # only needed for scripts and live tests
npm run dev                                    # http://localhost:3000
```

Full instructions: [docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md). Supabase configuration: [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md).

### Environment variables

| File | Variable | Secret? |
| --- | --- | --- |
| `frontend/.env.local` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL` | No. They reach the browser, and every query is still limited by RLS. |
| `backend/.env.local` | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | No |
| `backend/.env.local` | `SUPABASE_SERVICE_ROLE_KEY` | **Yes.** It bypasses RLS. Used only by `admin:grant` and test setup and clean-up. |
| `backend/.env.local` | `SUPABASE_DB_URL` | **Yes.** It contains the database password. Used only by `db:push`, `db:inspect` and `db:types:remote`. |

All `.env*` files except the `.env.example` templates are git-ignored. The running web app never reads `backend/.env.local`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js development server, production build, production server |
| `npm run lint` / `typecheck` | ESLint and TypeScript for the frontend and the tooling |
| `npm test` | Unit and database tests (offline, about 1.5 min) |
| `npm run test:live` | Tests against the real Supabase project with temporary test accounts |
| `npm run test:e2e` | Builds the app, then runs the Playwright browser tests against the real project |
| `npm run test:live:cleanup` | Removes any test accounts left behind by an interrupted run |
| `npm run db:verify` | Applies every migration to a fresh temporary database |
| `npm run db:push` | Dry run against the hosted database. Add `-- --apply` to apply new migrations. |
| `npm run db:inspect` | Read-only health report of the hosted database (tables, RLS, policies, grants, buckets) |
| `npm run db:types` / `db:types:remote` | Regenerate `frontend/src/types/database.types.ts` from the migrations, or from the live database |
| `npm run db:backup` | Saves the hosted data to `.cache/backups` (contains personal data; git-ignored) |
| `npm run smoke -- <url>` | Read-only check of a running site |
| `npm run admin:grant -- <email> [--revoke]` | Grant or revoke the admin role (admin is never available through sign-up) |

## Documentation

| Document | Contents |
| --- | --- |
| [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md) | Status of every checkpoint item |
| [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) | Goals, users and features |
| [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) | How the pieces fit together, and the folder structure |
| [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | Tables, relationships, RLS, storage, booking engine |
| [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | Server Actions, database functions (RPC) and table access |
| [docs/AUTHENTICATION_AND_AUTHORIZATION.md](docs/AUTHENTICATION_AND_AUTHORIZATION.md) | Sign-up, sessions, roles, admin access, route protection |
| [docs/AUTHENTICATION_SESSION_FIX.md](docs/AUTHENTICATION_SESSION_FIX.md) | The sign-out and password-reset bug: causes, fix, tests |
| [docs/BOOKING_WORKFLOW.md](docs/BOOKING_WORKFLOW.md) | Availability, requests, decisions, cancellation, concurrency |
| [docs/VERIFICATION_WORKFLOW.md](docs/VERIFICATION_WORKFLOW.md) | Women-focused verification: checklist, evidence, decisions |
| [docs/NOTIFICATION_SYSTEM.md](docs/NOTIFICATION_SYSTEM.md) | Who is told about what |
| [docs/ADMIN_DASHBOARD.md](docs/ADMIN_DASHBOARD.md) | Guide for administrators |
| [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md) | What was checked, and remaining risks |
| [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) | Going live, checks, backups |
| [docs/FUTURE_MOBILE_APP_READINESS.md](docs/FUTURE_MOBILE_APP_READINESS.md) | What a mobile app could reuse |
| [docs/FINAL_PROJECT_AUDIT.md](docs/FINAL_PROJECT_AUDIT.md) | What was found before the final phase and on 29 December |
| [docs/STUDENT_FEEDBACK_IMPLEMENTATION.md](docs/STUDENT_FEEDBACK_IMPLEMENTATION.md) | Student feedback and what changed |
| [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) | Applying migrations, Auth settings, email, storage |
| [docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md) | Installing and running locally, troubleshooting |
| [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) | Test suites, what they cover, latest results |
| [docs/DEVELOPMENT_PROGRESS.md](docs/DEVELOPMENT_PROGRESS.md) | Development log: phases, decisions, issues found and fixed |
| [backend/README.md](backend/README.md) | The backend folder and the Supabase CLI |

## Deployment (Vercel)

In short; the full steps are in the [deployment guide](docs/DEPLOYMENT_GUIDE.md).

1. Import the repository in Vercel and set **Root Directory** to `frontend`.
2. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SITE_URL` (your Vercel URL).
3. In Supabase, under Authentication → URL Configuration, set the Site URL to the Vercel URL and add `<vercel-url>/**` to the redirect URLs.
4. Do **not** add `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_DB_URL` to Vercel. The app doesn't need them.
5. Grant the first administrator with `npm run admin:grant`. Without one, no listing can be approved.
