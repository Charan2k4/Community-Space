# System architecture

## Overview

```
 Browser ──HTTPS──► Next.js 16 (frontend/)                    Supabase (backend/)
                    ├─ proxy.ts: refresh session cookie,  ──► Auth (email/password, JWT)
                    │  redirect signed-out users             PostgREST ─► PostgreSQL 17
                    ├─ Server Components: read data      ──►   (RLS on every table,
                    ├─ Server Actions: validate (Zod),          column grants, triggers,
                    │  then write                          ──►   SECURITY DEFINER RPCs)
                    └─ Client Components: forms, uploads ──► Storage (space-photos,
                       (publishable key + user session)       profile-photos, and the
                                                              private verification-evidence)
```

- **No custom API server.** Next.js renders pages and runs Server Actions. Supabase provides the database, auth and storage.
- **One security boundary: the database.** All requests reach Supabase with the **publishable key and the user's own session**. Whatever the code does, the database decides what each user may read and write through:
  - Row Level Security
  - column privileges
  - triggers
  - `SECURITY DEFINER` functions

  The UI checks permissions too, for a better experience, but it is never the only check.
- **No fake or scheduled extras.** Notifications, audit entries and review history are written by the database in the same transaction as the event they describe.
- **The service-role key** is never used by the web app. Only command-line scripts and test setup and clean-up use it.

## Request flow example: requesting a booking

1. The browser posts the form. `requestBooking()`, a Server Action, validates the input with the same Zod schema the form used.
2. The action inserts into `bookings` as the signed-in user.
3. The `validate_booking_insert` trigger runs in the database. It checks the space is published, the time falls inside open availability and is not blocked or already booked, the attendees fit the capacity and the resources are offered. It forces `status = 'pending'`.
4. RLS confirms the row belongs to the requester. Database errors are mapped to friendly messages (`lib/action-result.ts`).
5. The action revalidates the affected pages and returns `{ ok, data, message }`. The client then redirects to the request page.

See [BOOKING_WORKFLOW.md](BOOKING_WORKFLOW.md) for the full lifecycle.

## Repository structure

```
frontend/                         Next.js app (npm workspace "frontend")
  src/app/                        Routes
    (site)/                       Public: /, /explore, /spaces/[id], /organizations/[id], /how-it-works
    (auth)/                       /login, /register?as=seeker|owner|organization, /forgot-password, /update-password
    auth/confirm/route.ts         Email-link handler (token_hash or PKCE code)
    auth/ended/route.ts           Removes the cookies of a session that has ended
    dashboard/                    Signed-in area: requests, favourites, profile, spaces, bookings, organisations,
                                  verifications, notifications, enquiries, reports
    admin/                        Admin area (checked server-side against user_roles)
    api/v1/                       Read-only public API
    evidence/[id]/                Checked, short-lived access to verification files
  src/features/<feature>/         auth, profile, organizations, spaces, availability, bookings, favorites, discovery,
                                  verification, reports, enquiries, notifications, impact, admin, api, home
    schemas.ts                    Zod schemas shared by the form and the Server Action
    actions.ts                    Server Actions ("use server"): the only write path
    queries.ts                    Server-side reads
    components/                   Feature UI
  src/components/ui/              shadcn/ui primitives
  src/components/layout/          Header, footer, dashboard navigation
  src/components/common/          Shared building blocks (page header, empty state, status badges, dialogs)
  src/lib/                        Supabase clients (browser, server, proxy), auth helpers, formatting,
                                  schedule maths, constants, ActionResult helpers
  src/schemas/                    Shared Zod pieces (email, phone, UUID)
  src/types/                      database.types.ts (generated) and app type aliases
  src/styles/globals.css          Tailwind 4 theme
  src/proxy.ts                    Next.js 16 proxy (formerly middleware)
backend/
  supabase/migrations/            The database, as ordered SQL migrations
  supabase/config.jsonc           Supabase CLI config (run with --workdir backend)
tests/
  unit/                           Vitest: pure logic and validation
  integration/db/                 Vitest: SQL-level tests on embedded PostgreSQL 17
  integration/live/               Vitest: tests against the hosted Supabase project
  e2e/                            Playwright: browser tests against the production build
scripts/                          db-push, db-inspect, grant-admin, gen-types-remote, cleanup-live-test-data,
                                  verify-migrations, with-test-db, load-env, db-backup, smoke-test, vitest,
                                  make-icons (browser icons from the logo)
docs/                             This documentation
package.json                      Workspace root: tooling and test dependencies, scripts
```

### Differences from the originally requested tree, and why

| Requested | Implemented | Reason |
| --- | --- | --- |
| `frontend/components/{common,layout,forms,ui}` | `frontend/src/components/{common,layout,ui}`. Form components live in each feature's `components/`. | Forms are feature-specific (space form, booking form…). Keeping them beside their schema and action is easier to maintain. `src/` is the Next.js convention. |
| `frontend/services/` | `frontend/src/features/*/actions.ts` and `queries.ts` | Server Actions and server-side queries are the service layer in Next.js. A separate `services/` folder would only re-export them. |
| `frontend/hooks/` | Not created | No custom hooks were needed. React 19's `useOptimistic` and `useTransition` and React Hook Form cover the needs. |
| `backend/database/{migrations,seeds,schema}`, `backend/functions`, `backend/storage`, `backend/policies`, `backend/types` | `backend/supabase/migrations/` (one file per concern). Types live in `frontend/src/types`. | The Supabase CLI requires `<workdir>/supabase/migrations`. Copies in other folders would drift. See [backend/README.md](../backend/README.md). |
| `tests/{unit,integration,e2e}` | Same, with `integration/` split into `db/` (offline) and `live/` (hosted) | Separates fast offline tests from tests that need the hosted project |
| Root `package.json` "only if needed" | Present | Needed for the npm workspace (one lockfile, one `node_modules`) and for test and script tooling shared across folders |

## Key technical decisions

- **Next.js 16 conventions.**
  - `proxy.ts` replaces `middleware.ts`.
  - `params` and `searchParams` are async.
  - Server Actions handle every write.
  - The proxy only refreshes the session and redirects signed-out users. Real authorisation happens in pages (`requireUser`) and in the database.
- **Identity from verified JWTs.** `supabase.auth.getClaims()` verifies the token, and pages also ask Supabase Auth whether its session still exists ([why](AUTHENTICATION_SESSION_FIX.md)). Roles are read from `user_roles` and never from client input or user metadata.
- **Explicit grants.** Default privileges for `anon` and `authenticated` are revoked, then granted per table and per column. A missing grant fails closed.
- **Time zones.** Availability and bookings are stored as a local date plus wall-clock times in the space's IANA time zone (default `Asia/Kolkata`). "Now" is computed in that zone, both in the database and on the server.
- **Concurrency.** An exclusion constraint on accepted bookings and row locks in `decide_booking` make double-booking impossible.
- **Error handling.** Every Server Action returns `ActionResult` (`{ ok: true, data, message }` or `{ ok: false, error, fieldErrors }`). Known database errors (named constraints, permission errors, friendly `RAISE` messages) are mapped to plain-language messages. Unexpected errors show a generic message to the user and are logged server-side with their code and details.
- **Dropped connections.** `lib/supabase/resilient-fetch.ts` repeats reads and sign-in up to twice when the connection to Supabase drops or stalls (8 seconds for a read, 20 for a change), and never repeats a write that may have arrived. A read that still fails is an error with "Try again"; it is never shown as "nothing found".
- **Two env files.** `frontend/.env.local` holds only `NEXT_PUBLIC_*` values. `backend/.env.local` holds secrets for scripts and tests only.
- **Design system.**
  - Colours, type sizes and spacing are utilities in `styles/globals.css`.
  - `components/layout/logo.tsx` is the only drawing of the logo. After changing it, run `node scripts/make-icons.mjs` for the browser and phone icons.
  - A `Card` is an open section with a line above it. Boxes are kept for things people act on: space cards, booking and decision panels.
