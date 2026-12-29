# Development progress log

A chronological record of how the project was built, what was decided, and what went wrong and was fixed. For the current status of each checkpoint item, see [PROJECT_PROGRESS.md](../PROJECT_PROGRESS.md).

## Phase 1: Building Checkpoints 1–5 (offline)

**Goal:** implement the full feature set and database without access to the hosted database password.

- Inspected the empty folder and the project scope, then chose the stack: Next.js 16, Supabase, Tailwind 4, shadcn/ui, Zod 4 and React Hook Form.
- Designed the database as 9 ordered migrations:
  - foundation
  - profiles and roles
  - organisations
  - spaces
  - availability and bookings
  - RLS and grants
  - discovery functions
  - storage
  - location privacy
- Built every page and Server Action for Checkpoints 1–5.
- **Testing without Docker.** The C: drive had under 1 GB free and Docker's disk image lived there. Instead, an embedded PostgreSQL 17 runs every migration behind a small Supabase shim (roles, `auth.uid()`, storage schema).
- Wrote 81 database tests (RLS, booking engine, concurrency, search, storage) and 31 unit tests.
- **Issue found and fixed:** a space's street address and coordinates were readable through the public API. Migration `…000900_space_location_privacy` revokes those columns and adds `get_space_location()`, which returns them only to managers, admins and accepted requesters.

Commit: `883e16f` "Baseline: Checkpoints 1-5 implementation before monorepo restructure"

## Phase 2: Monorepo restructure

**Goal:** a professional layout with separate frontend and backend.

- Moved the Next.js app into `frontend/` with `git mv`, so file history is kept.
- Moved the Supabase CLI project to `backend/supabase/`. The CLI runs with `--workdir backend`.
- Split the tests into `tests/unit`, `tests/integration/db` and later `tests/integration/live` and `tests/e2e`.
- Made the root an npm workspace (tooling and tests), with `frontend` as the workspace.
- Moved `globals.css` to `src/styles/` and renamed `components/shared` to `components/common`.
- **Split the environment:**
  - `frontend/.env.local` holds only `NEXT_PUBLIC_*` values.
  - `backend/.env.local` holds the service-role key and database URL.
  - Both are git-ignored, and placeholder templates are committed.
- **Not deleted:** the old root `.env.local`. The automated deletion was blocked by a safety check. It is git-ignored and no longer read by anything, and should be deleted by hand.
- Added `.gitattributes` (LF line endings).
- Typecheck, lint, 112 tests, migration verification and the production build all passed after the move.

Commit: `911d39d` "Restructure into frontend/backend monorepo"

## Phase 3: Hosted database

**Goal:** apply the schema to the real project safely, and verify it.

1. **Credentials check** (no secrets printed): the database URL is well-formed, uses the Session pooler, belongs to project `ctlsjygyxlhwvszsppht`, and has a real password. The connection succeeded.
2. **Inspection before any change:** the project was empty, with no app tables, buckets, users or migration history. The only object was the pre-existing `ensure_rls` event trigger, which is compatible and was left untouched.
3. **Dry run**, then `npm run db:push -- --apply`: all 9 migrations applied.
4. **`npm run db:inspect`:** all checks passed (tables, RLS, 33 policies, constraints, function and column privileges, auth trigger, buckets, 8 storage policies, settings seed).
5. **Types:** types regenerated from the live schema were identical to those from the migrations.
6. **Live API tests** (32) against Auth, PostgREST, RLS and Storage, using temporary pre-confirmed `cs-live-test-` accounts. All pass, and 0 rows remain afterwards.
   - One test expectation was corrected: the capacity error message wording.

Commit: `928b64f` "Apply migrations to Supabase; add live verification tooling and tests"

## Phase 4: Browser end-to-end tests and documentation

- Added Playwright (Chromium) tests that run against the production build and the hosted project:
  - registration roles and validation
  - sign-in errors, protected-route redirects, sign-out
  - admin-area access
  - listing creation with photo upload and availability
  - search, booking request, owner acceptance and address reveal
  - favourites
- **Two flaky tests were fixed. Both were test timing issues, not app bugs:**
  - The favourites test now waits for the server's confirmation.
  - The photo test now waits for hydration before attaching the file.
- **Small fix found while documenting:** signed-in users opening `/login?next=…` are now redirected with `safeNextPath()` and URL resolution. A query string in `next` is kept, and anything that isn't a same-site path falls back to `/dashboard`. Covered by a new e2e test.
- Wrote the documentation set: overview, architecture, database, API, auth, booking workflow, Supabase setup, local setup, testing, and this log.

Commits: `47cb7b2` "Add Playwright end-to-end tests against the live Supabase project", plus the documentation commit that follows it.

## Phase 5: First round of student feedback (23 Dec 2026)

Navigation, sign-out, filters, form controls, the activity taxonomy and the visual redesign. Details: [STUDENT_FEEDBACK_IMPLEMENTATION.md](STUDENT_FEEDBACK_IMPLEMENTATION.md).

## Phase 6: Checkpoints 6–8 and second round of feedback (26 Dec 2026)

Branch `feature/checkpoints-6-8`.

- **Audit first:** [FINAL_PROJECT_AUDIT.md](FINAL_PROJECT_AUDIT.md).
- **Database:** six additive migrations. The one existing public listing stayed public and was queued for review.
- **Checkpoint 6:** women-focused verification, reports, notifications, enquiries.
- **Checkpoint 7:** listing approval, administration pages, account restriction, analytics, audit log.
- **Calendar, recorded attendance and Community Impact.** Main decision: impact counts only recorded facts, so the figures start low.
- **Checkpoint 8:** a scenario test for each role, security headers, smoke test, backup script, deployment guide, read-only API.
- **Main decisions:**
  - notifications and audit entries are written inside the database transaction, so they cannot be missing or invented;
  - approval is enforced by a trigger, so a direct API call cannot skip it;
  - a dropped connection is an error, never "nothing found".
- **Problems found and fixed:** see [TESTING_REPORT.md](TESTING_REPORT.md#issues-found-by-these-tests-and-fixed) and [SECURITY_REVIEW.md](SECURITY_REVIEW.md#found-and-fixed).

## Phase 7: Sign-out fix, design feedback and final checks (29 Dec 2026)

On `main`.

- **Sign-out and password reset:** the reported bug was reproduced first, then fixed. Three separate causes: [AUTHENTICATION_SESSION_FIX.md](AUTHENTICATION_SESSION_FIX.md).
- **Design feedback:** community hall logo, smaller navigation, tighter spacing, a clear type scale, open sections instead of cards: [third round of feedback](STUDENT_FEEDBACK_IMPLEMENTATION.md#third-round-of-feedback-29-december-2026).
- **Speed of the hosted database:** two full browser runs failed because the database stopped answering. Looking inside it showed that saving a space read every time zone file on the server, and that administration pages counted everything twice. Both fixed, the first with a migration that changes functions only.
- **Main decision:** changing the password signs out every device.

## Open items handed to the project owner

1. **Delete the old root `.env.local`.** It is unused and git-ignored, but it still contains secrets.
2. **Set the Supabase Auth URLs and email templates** in the dashboard ([SUPABASE_SETUP.md](SUPABASE_SETUP.md)). Configure custom SMTP before launch.
3. **Deploy** ([DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)). It needs a Vercel account and approval.
4. **Free up space on C:** (under 1 GB free) to keep Windows and Docker healthy. Nothing was deleted from it.
