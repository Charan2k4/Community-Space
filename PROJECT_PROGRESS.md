# Project progress

Status values:

- **NOT STARTED**
- **IN PROGRESS**
- **IMPLEMENTED**: code written; it builds and renders
- **TESTED**: verified by automated tests on a local PostgreSQL 17 (unit or database tests)
- **COMPLETED**: tested *and* verified on the hosted Supabase project, by the live API tests or the browser end-to-end tests

_Last updated: 22 Dec 2026_

## Summary

| Checkpoint | Status | Notes |
| --- | --- | --- |
| 1. Foundation, database and authentication | **COMPLETED** | The email-link steps (confirmation and password reset) are IMPLEMENTED, not yet exercised automatically. See below. |
| 2. Main interface and dashboards | **COMPLETED** (core flows) | The landing page, the admin page details and responsive layouts are IMPLEMENTED, not yet checked on real devices. |
| 3. Space listing and organisation management | **COMPLETED** | Organisation management is verified through the live API, not through the browser. |
| 4. Discovery, search and women-focused features | **COMPLETED** | |
| 5. Availability and booking management | **COMPLETED** | Includes concurrent acceptance on the hosted database |
| 6–8 | NOT STARTED | Out of scope for this phase |

**Verification on the hosted project (`ctlsjygyxlhwvszsppht`), 22 Dec 2026:**

- **Migrations:** all 9 applied with `npm run db:push -- --apply`.
- **Health report:** `npm run db:inspect` passes every check:
  - 12 tables, all with RLS
  - 33 table policies and 8 storage policies
  - the expected constraints, grants and buckets
- **Types:** types generated from the live database are identical to those generated from the migrations, so there is no drift.
- **Live API tests:** 32/32 pass.
- **Browser tests:** 9/9 pass (Playwright, production build).
- **Clean-up:** after each run the hosted project holds 0 test users, spaces, bookings, organisations and files.

Details and commands: [docs/TESTING.md](docs/TESTING.md).

---

## Checkpoint 1: Project foundation, database design and authentication

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Monorepo structure (frontend, backend, tests, scripts, docs) and user roles (seeker, owner, organisation representative, admin) | COMPLETED | [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md), `user_roles`, live `auth.live.test.ts` |
| 2 | Next.js ↔ Supabase connection (`@supabase/ssr`, session refresh in `proxy.ts`) | COMPLETED | e2e: sign-in, protected-route redirect, sign-out |
| 3 | Schema for users, organisations, spaces, bookings, availability | COMPLETED | Applied remotely; `db:inspect` |
| 4 | Supabase Auth: email/password, email confirmation required | COMPLETED | Live: confirmation is required, and unconfirmed accounts can't sign in |
| 4a | Email confirmation link and password-reset link handling (`/auth/confirm`) | IMPLEMENTED | Not automated, to avoid sending real emails. Needs a manual check after the Auth URL settings in [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md). |
| 5 | Registration (separate flows for seeker, owner and organisation), login, logout | COMPLETED | e2e: role tabs, validation, login errors, sign-out. Live: sign-up trigger creates profile and roles. |
| 6 | Profiles and role-based access. Admin can't be self-assigned. | COMPLETED | Live: admin in sign-up metadata is ignored, and self-escalation is blocked. e2e: `/admin` is denied to a seeker and allowed for a granted admin. |
| 7 | Row Level Security on every table, column grants, private helper schema | COMPLETED | `db:inspect`; live privacy tests; 81 database tests |

## Checkpoint 2: Main interface and user dashboards

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Landing page (hero search, categories, featured and women-friendly spaces, live stats, how it works) | IMPLEMENTED | Renders in the production build; no automated assertions on its content |
| 2 | Navigation: Home, Explore Spaces, How It Works, My Requests, List a Space (role-aware, mobile menu) | COMPLETED | Used throughout the e2e tests |
| 3 | Separate seeker and owner interfaces | COMPLETED | e2e: the owner manages listings and bookings; the seeker manages requests and favourites |
| 4 | Seeker dashboard (overview, requests, favourites) | COMPLETED | e2e: greeting, request detail, favourites list |
| 5 | Owner dashboard (spaces, incoming requests, upcoming bookings) | COMPLETED | e2e: space overview, photos, availability, booking decision |
| 6 | Initial admin dashboard (admin-only, platform stats, low-cost thresholds) | COMPLETED (access control) · IMPLEMENTED (content) | e2e: admin access allowed and denied |
| 7 | Responsive layouts (mobile-first; sidebar on desktop, scrolling nav chips on mobile) | IMPLEMENTED | e2e runs at desktop size only. Needs a visual check on phones. |

## Checkpoint 3: Space listing and organisation management

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Create and list spaces (draft or publish) | COMPLETED | e2e: create and publish through the form. Live: only the owner role can list; drafts are hidden. |
| 2 | Name, category, description, location, time zone | COMPLETED | e2e form; validation tests |
| 3 | Capacity, purposes, facilities, resources, pricing (free, discounted, paid), usage rules | COMPLETED | Live capacity and resource checks; database pricing checks |
| 4 | Photo uploads to Supabase Storage (max 10, 5 MB, reorder, cover, delete) | COMPLETED (upload, access rules) · TESTED (limit, reorder) | e2e upload. Live: public URL, foreign folder and wrong type refused, strangers can't delete. |
| 5 | Edit and manage listings (publish, unpublish, safe delete or archive) | COMPLETED | Live: unpublish and republish, non-manager edit and delete blocked. Database: archive on delete. |
| 6 | Organisation profiles (NGO, housing society, college…), public page | COMPLETED (API) · IMPLEMENTED (UI) | Live `organizations-favorites.live.test.ts` |
| 7 | Representatives and managers manage organisation spaces; member roles | COMPLETED (API) · IMPLEMENTED (UI) | Live: a manager lists for the organisation; outsiders are blocked |

## Checkpoint 4: Space discovery, search and women-focused features

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Explore directory with paging | COMPLETED | e2e search on `/explore`; database paging tests |
| 2 | Search by name, location, neighbourhood, activity | COMPLETED | e2e name search; live search; database search tests |
| 3 | Filters: location, category, availability on a date, price tiers, facilities, capacity | COMPLETED | Live search with filters; 14 database search tests |
| 4 | Space detail pages | COMPLETED | e2e: public page shows the city but not the street address |
| 5 | Owner and organisation info (privacy-safe host card, organisation card) | COMPLETED | Live profile privacy; `get_space_host()` |
| 6 | Women-friendly and women-only categories, collections | COMPLETED | Live women filters |
| 7 | Women-specific filters: washroom, childcare, hygiene, privacy, security | COMPLETED | Live women filters; database tests |
| 8 | Women-led badge, women-focused activities, affordable filter (configurable low-cost thresholds) | COMPLETED | Settings row seeded remotely; database tests |
| 9 | Favourites | COMPLETED | e2e save and list; live privacy |

Women-focused labels show as **self-reported** until verified. Verification is Checkpoint 6, and live tests confirm that owners can't mark them verified themselves.

## Checkpoint 5: Availability and booking management

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Owners define dates and time slots (date range × weekdays × up to 6 slots) | COMPLETED | e2e "Add slots" |
| 2 | Block dates or times (whole day or partial) | COMPLETED | Live: requests in blocked periods are refused |
| 3 | Booking request form (only open times can be picked) | COMPLETED | e2e: calendar offers only open dates; request sent |
| 4 | Date, start and end time, purpose, activity description, attendees | COMPLETED | e2e form; live validation |
| 5 | Resources and optional note | COMPLETED | Live: unknown resources are refused |
| 6 | Requests stored as Pending (client-supplied status ignored) | COMPLETED | Live: pending; requesters can't change status |
| 7 | Accept or reject with an optional response | COMPLETED | e2e accept; live: only the owner decides |
| 8 | Status tracking (pending, accepted, rejected, cancelled, expired) | COMPLETED | e2e: Pending, then Accepted in both dashboards |
| 9 | No overlapping accepted bookings, including under concurrency | COMPLETED | Live: two simultaneous accepts, exactly one succeeds. Database: lock-wait and constraint tests. |
| 10 | Availability updates on accept, reject and cancel; accepted bookings protected | COMPLETED | Live: public schedule shows booked time without personal data; cancelling releases the slot |
| 11 | Address shared only after acceptance | COMPLETED | e2e and live |

---

## Decisions

- **Monorepo layout.**
  - `frontend/` is the Next.js app.
  - `backend/supabase/` is the Supabase CLI project, holding the database as migrations.
  - Tooling and tests live at the root.

  Details: [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md).
- **Two env files.** `frontend/.env.local` holds only browser-safe values. `backend/.env.local` holds the service-role key and database URL, which only scripts and tests read.
- **Location privacy.** The public API can't read a space's street address, postal code or coordinates. They are revealed only to managers, admins and requesters with an accepted booking (`get_space_location()`).
- **Docker-free database tests.** Embedded PostgreSQL 17 replaces `supabase start`, because the machine's C: drive is almost full.
- **Live tests use temporary accounts only.** Accounts are pre-confirmed with the admin API, so no emails are sent. Their addresses start with `cs-live-test-` at `example.com`, and every row they create is deleted afterwards. No real user data is touched.
- **The organisation documents bucket is not created.** It belongs to the Checkpoint 6 verification workflow and must be private.

## Known limitations and next steps

- **Supabase Auth URL configuration and email templates.** These must be set in the dashboard by the project owner (see [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md)). Until then, confirmation links point to the project's default Site URL.
- **Custom SMTP.** Configure it before real users sign up. The built-in sender allows only a few emails per hour.
- **Photo URLs.** `space-photos` is a public bucket. A photo uploaded to a draft listing can be opened by anyone who has its exact (random) URL, though it is never listed or searchable.
- **Notifications.** Booking notifications (in-app or email) are Checkpoint 6. Until then, users see status changes in their dashboards.
- **Expired requests.** Expired pending requests are shown as "Expired" but stay `pending` in the database. A scheduled clean-up job could be added later.
