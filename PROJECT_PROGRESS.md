# Project progress

Status values: **NOT STARTED** · **IN PROGRESS** · **IMPLEMENTED** (code written and builds) · **TESTED** (verified by automated tests) · **COMPLETED** (tested *and* verified live on the hosted Supabase project)

_Last updated: 22 Dec 2026_

## Summary

| Checkpoint | Status | Notes |
| --- | --- | --- |
| 1. Foundation, database and authentication | **TESTED** | Auth pages need a live check once the database is migrated |
| 2. Main interface and dashboards | **IMPLEMENTED** | Builds, renders and redirects correctly. UI flows not yet run end-to-end. |
| 3. Space listing and organisation management | **TESTED** (database rules) · UI **IMPLEMENTED** | Photo upload needs a live Storage check |
| 4. Discovery, search and women-focused features | **TESTED** (search engine) · UI **IMPLEMENTED** | |
| 5. Availability and booking management | **TESTED** (booking engine, including concurrency) · UI **IMPLEMENTED** | |
| 6–8 | NOT STARTED | Out of scope for this phase |

**Why nothing is COMPLETED yet:**

- All 9 database migrations are written and verified on PostgreSQL 17 by 112 automated tests.
- They have **not yet been applied to the hosted Supabase project** (`ctlsjygyxlhwvszsppht`). That needs the database password.
- **To finish:**
  1. Put the Session-pooler URI in `SUPABASE_DB_URL` in `.env.local`.
  2. Run `npm run db:push -- --apply`.
  3. Run the manual test pass in [docs/TESTING.md](docs/TESTING.md).

  After that, the checkpoints can move to COMPLETED.

---

## Checkpoint 1: Project foundation, database design and authentication

| # | Item | Status | Where |
| --- | --- | --- | --- |
| 1 | App structure and user roles (seeker, owner, organisation representative, admin) | TESTED | `src/features/*`, `user_roles`, [docs/DATABASE.md](docs/DATABASE.md) |
| 2 | Next.js and Supabase connection (`@supabase/ssr`, session refresh in `proxy.ts`) | IMPLEMENTED | `src/lib/supabase/*`, `src/proxy.ts` |
| 3 | Schema for users, organisations, spaces, bookings, availability | TESTED | `supabase/migrations/` |
| 4 | Supabase Auth: email/password with email confirmation and password reset | IMPLEMENTED | `src/features/auth/*`, `src/app/auth/confirm` |
| 5 | Registration (separate flows for seeker, owner and organisation), login, logout | IMPLEMENTED | `/register?as=…`, `/login` |
| 6 | Profiles and role-based access. Admin can't be self-assigned. | TESTED | `auth-roles.test.ts`, `/dashboard/profile` |
| 7 | Row Level Security on every table, column grants, private helper schema | TESTED | `…000600_…`, `…000900_…`, all database tests |

## Checkpoint 2: Main interface and user dashboards

| # | Item | Status | Where |
| --- | --- | --- | --- |
| 1 | Landing page (hero search, categories, featured and women-friendly spaces, live stats, how it works) | IMPLEMENTED | `src/app/(site)/page.tsx` |
| 2 | Navigation: Home, Explore Spaces, How It Works, My Requests, List a Space (role-aware, mobile menu) | IMPLEMENTED | `src/components/layout/*` |
| 3 | Separate seeker and owner interfaces | IMPLEMENTED | Dashboard navigation groups by role |
| 4 | Seeker dashboard (overview, requests, favourites) | IMPLEMENTED | `/dashboard`, `/dashboard/requests`, `/dashboard/favorites` |
| 5 | Owner dashboard (spaces, incoming requests, upcoming bookings) | IMPLEMENTED | `/dashboard/spaces`, `/dashboard/bookings` |
| 6 | Initial admin dashboard (admin-only, platform stats, low-cost thresholds) | IMPLEMENTED | `/admin` |
| 7 | Responsive layouts (mobile-first; sidebar on desktop, scrolling nav chips on mobile) | IMPLEMENTED | Checked in code; needs a visual check on real devices |

## Checkpoint 3: Space listing and organisation management

| # | Item | Status | Where |
| --- | --- | --- | --- |
| 1 | Create and list spaces (draft or publish) | TESTED | `spaces-storage.test.ts`, `/dashboard/spaces/new` |
| 2 | Name, category, description, location, time zone | TESTED | `spaceDetailsSchema`, database checks |
| 3 | Capacity, purposes, facilities, resources, pricing (free, discounted, paid), usage rules | TESTED | `spaces_pricing_consistent`, `validation.test.ts` |
| 4 | Photo uploads to Supabase Storage (max 10, 5 MB, reorder, cover, delete) | TESTED (policies) · IMPLEMENTED (UI) | `space-photos` bucket, `/dashboard/spaces/[id]/photos` |
| 5 | Edit and manage listings (publish, unpublish, safe delete or archive) | TESTED | `delete_space()`, `/dashboard/spaces/[id]` |
| 6 | Organisation profiles (NGO, housing society, college…), public page | TESTED | `organizations.test.ts`, `/organizations/[id]` |
| 7 | Representatives and managers manage organisation spaces; member roles | TESTED | Organisation RPCs, `/dashboard/organizations/[id]` |

## Checkpoint 4: Space discovery, search and women-focused features

| # | Item | Status | Where |
| --- | --- | --- | --- |
| 1 | Explore directory with paging | TESTED | `search_spaces()`, `/explore` |
| 2 | Search by name, location, neighbourhood, activity | TESTED | `search.test.ts` |
| 3 | Filters: location, category, availability on a date, price tiers, facilities, capacity | TESTED | `search.test.ts`, `validation.test.ts` |
| 4 | Space detail pages | IMPLEMENTED | `/spaces/[id]` |
| 5 | Owner and organisation info (privacy-safe host card, organisation card) | TESTED | `get_space_host()`, profile visibility tests |
| 6 | Women-friendly and women-only categories, collections | TESTED | `?collection=women`, `women-ngo` |
| 7 | Women-specific filters: washroom, childcare, hygiene, privacy, security | TESTED | `search.test.ts` |
| 8 | Women-led badge, women-focused activities, affordable filter (configurable low-cost thresholds) | TESTED | `platform_settings`, `is_low_cost()` |

Women-focused labels show as **self-reported** until verified. The verification workflow is Checkpoint 6.

## Checkpoint 5: Availability and booking management

| # | Item | Status | Where |
| --- | --- | --- | --- |
| 1 | Owners define dates and time slots (bulk: date range × weekdays × up to 6 slots) | TESTED | `space_availability`, `/dashboard/spaces/[id]/availability` |
| 2 | Block dates or times (whole day or partial) | TESTED | `space_unavailable_periods` |
| 3 | Booking request form (only open times can be picked) | IMPLEMENTED | `booking-request-form.tsx` |
| 4 | Date, start and end time, purpose, activity description, attendees | TESTED | `validate_booking_insert` |
| 5 | Resources and optional note | TESTED | Resources must be offered by the space |
| 6 | Requests stored as Pending (client-supplied status ignored) | TESTED | `bookings.test.ts` |
| 7 | Accept or reject with an optional response | TESTED | `decide_booking()` |
| 8 | Status tracking (pending, accepted, rejected, cancelled, expired) | IMPLEMENTED | `/dashboard/requests`, booking detail page |
| 9 | No overlapping accepted bookings, including under concurrency | TESTED | Exclusion constraint, row locks, concurrency tests |
| 10 | Availability updates on accept, reject and cancel; accepted bookings protected | TESTED | `get_space_schedule()`, cancellation tests |

---

## Decisions made along the way

- **One `.env.local`.** Next.js serves both the browser app and the server code, so there are no separate frontend and backend env files. Only `NEXT_PUBLIC_*` variables reach the browser. The service-role key is only used by the `admin:grant` script.
- **Location privacy** (added late in this phase): the public API can't read a space's street address, postal code or coordinates. They are revealed only to managers, admins and requesters with an accepted booking (`get_space_location()`).
- **Docker-free database tests.** Embedded PostgreSQL 17 replaces `supabase start`. The development machine's C: drive is almost full, and Docker's disk image lives there.
- **Organisation documents bucket not created.** It belongs to the Checkpoint 6 verification workflow and must be private.

## Known limitations and next steps

- Apply the migrations to the hosted project (`npm run db:push -- --apply`), then run the manual test pass.
- Add Playwright end-to-end tests for sign-up, listing and booking once the hosted database exists.
- Configure custom SMTP in Supabase. The built-in sender allows only a few emails per hour.
- Booking notifications (in-app or email) are Checkpoint 6. Until then, users see status changes in their dashboards.
- Expired pending requests are shown as "Expired" but stay `pending` in the database. A scheduled clean-up job could be added later.
