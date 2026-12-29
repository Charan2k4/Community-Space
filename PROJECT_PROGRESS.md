# Project progress

Status values:

- **NOT STARTED**
- **IN PROGRESS**
- **IMPLEMENTED**: code written; it builds and renders
- **TESTED**: verified by automated tests on a local PostgreSQL 17 (unit or database tests)
- **COMPLETED**: implemented, integrated, tested, *and* verified on the hosted Supabase project by the live API tests or the browser end-to-end tests

_Last updated: 29 Dec 2026_

## Summary

| Checkpoint | Status | Notes |
| --- | --- | --- |
| 1. Foundation, database and authentication | **COMPLETED** | Sign-out and password reset were repaired on 29 Dec. The emails themselves still need a check with a real inbox. |
| 2. Main interface and dashboards | **COMPLETED** (core flows) | Responsive layouts are not yet checked on real phones. |
| 3. Space listing and organisation management | **COMPLETED** | |
| 4. Discovery, search and women-focused features | **COMPLETED** | |
| 5. Availability and booking management | **COMPLETED** | Includes concurrent acceptance on the hosted database |
| Student feedback: bug fixes and UI/UX redesign | **COMPLETED** (all 10 bugs, homepage) · **IMPLEMENTED** (visual polish) | See [the section below](#student-feedback-bug-fixes-and-uiux-redesign) and [docs/STUDENT_FEEDBACK_IMPLEMENTATION.md](docs/STUDENT_FEEDBACK_IMPLEMENTATION.md) |
| Second round of student feedback: layouts, calendar, Community Impact | **COMPLETED** (functions) · **IMPLEMENTED** (visual design) | Visual design was reviewed by eye, so it has no automated test |
| Third round of student feedback: sign-out bug, logo, navigation, spacing, typography, open layouts | **COMPLETED** (functions) · **IMPLEMENTED** (visual design) | [Details](docs/STUDENT_FEEDBACK_IMPLEMENTATION.md#third-round-of-feedback-29-december-2026) |
| 6. Verification, reports and notifications | **COMPLETED** | Notifications are in-app only |
| 7. Administration | **COMPLETED** | The project has an administrator |
| 8. Testing, security and deployment preparation | **COMPLETED** (testing, preparation) · **NOT STARTED** (deployment itself) | Deployment needs the owner's Vercel account and approval |

**Verification on the hosted project (`ctlsjygyxlhwvszsppht`), 29 Dec 2026:**

- **Database:** all 17 migrations applied; 25 tables, all with Row Level Security; 13 storage policies; every health check passes; no difference between the hosted and committed types.
- **Tests:** 137 unit, 126 database, 38 live API and 39 browser tests, all passing.
- **Build:** type check, lint, production build and smoke test pass locally.
- **Clean-up:** no test data left. The existing accounts and listing are unchanged.

Details, including earlier failures and their causes: [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md).

---

## Checkpoint 1: Project foundation, database design and authentication

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Monorepo structure (frontend, backend, tests, scripts, docs) and user roles (seeker, owner, organisation representative, admin) | COMPLETED | [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md), `user_roles`, live `auth.live.test.ts` |
| 2 | Next.js ↔ Supabase connection (`@supabase/ssr`, session refresh in `proxy.ts`) | COMPLETED | e2e: sign-in, protected-route redirect, sign-out |
| 3 | Schema for users, organisations, spaces, bookings, availability | COMPLETED | Applied remotely; `db:inspect` |
| 4 | Supabase Auth: email/password, email confirmation required | COMPLETED | Live: confirmation is required, and unconfirmed accounts can't sign in |
| 4a | Password-reset link and new password (`/auth/confirm`, `/update-password`) | COMPLETED | e2e `session.spec.ts` with real single-use links; unit `auth-confirm.test.ts` |
| 4b | Email confirmation link, and delivery of both emails | IMPLEMENTED | No emails are sent by the tests. Needs a manual check after the Auth URL settings in [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md). |
| 5 | Registration (separate flows for seeker, owner and organisation), login, logout | COMPLETED | e2e: role tabs, validation, login errors, sign-out. Live: sign-up trigger creates profile and roles. |
| 5a | A signed-out browser stays signed out (refresh, typed address, Back button, other tabs, reopened browser) | COMPLETED | e2e `session.spec.ts`; [docs/AUTHENTICATION_SESSION_FIX.md](docs/AUTHENTICATION_SESSION_FIX.md) |
| 6 | Profiles and role-based access. Admin can't be self-assigned. | COMPLETED | Live: admin in sign-up metadata is ignored, and self-escalation is blocked. e2e: `/admin` is denied to a seeker and allowed for a granted admin. |
| 7 | Row Level Security on every table, column grants, private helper schema | COMPLETED | `db:inspect`; live privacy tests; 83 database tests |

## Checkpoint 2: Main interface and user dashboards

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Landing page (hero search, categories, featured and women-friendly spaces, live stats, how it works) | COMPLETED | Redesigned after student feedback. e2e: hero calls to action, search, "Spaces That Empower Women" description and highlights. |
| 2 | Navigation: Home, Explore Spaces, How It Works, My Requests, List a Space (role-aware, mobile menu) | COMPLETED | Used throughout the e2e tests |
| 3 | Separate seeker and owner interfaces | COMPLETED | e2e: the owner manages listings and bookings; the seeker manages requests and favourites |
| 4 | Seeker dashboard (overview, requests, favourites) | COMPLETED | e2e: greeting, request detail, favourites list |
| 5 | Owner dashboard (spaces, incoming requests, upcoming bookings) | COMPLETED | e2e: space overview, photos, availability, booking decision |
| 6 | Initial admin dashboard (admin-only, platform stats, low-cost thresholds) | COMPLETED | Replaced by Checkpoint 7 |
| 7 | Responsive layouts (mobile-first; sidebar on desktop, scrolling nav chips on mobile) | IMPLEMENTED | Screenshots at 1366, 820 and 390 px; e2e checks that the main pages fit a 320-pixel screen. Not yet checked on physical phones. |

## Checkpoint 3: Space listing and organisation management

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Create and list spaces (draft or submit for approval) | COMPLETED | e2e: create, submit and approve through the forms. Live: only the owner role can list; drafts are hidden. |
| 2 | Name, category, description, location, time zone | COMPLETED | e2e form; validation tests |
| 3 | Capacity, purposes, facilities, resources, pricing (free, discounted, paid), usage rules | COMPLETED | Live capacity and resource checks; database pricing checks |
| 4 | Photo uploads to Supabase Storage (max 10, 5 MB, reorder, cover, delete) | COMPLETED (upload, access rules) · TESTED (limit, reorder) | e2e upload. Live: public URL, foreign folder and wrong type refused, strangers can't delete. |
| 5 | Edit and manage listings (publish after approval, unpublish, safe delete or archive) | COMPLETED | Live: unpublish and republish, non-manager edit and delete blocked. Database: archive on delete. |
| 6 | Organisation profiles (NGO, housing society, college…), public page | COMPLETED | Live `organizations-favorites.live.test.ts`; e2e: a signed-in account registers an organisation through the form |
| 7 | Representatives and managers manage organisation spaces; member roles | COMPLETED | Live: a manager lists for the organisation; outsiders are blocked. e2e: scenario E. |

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

Women-focused labels are the provider's own statement until an administrator verifies them (Checkpoint 6). Live tests confirm that owners can't mark them verified themselves.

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
| 12 | Availability calendar with available, pending, booked and unavailable days | COMPLETED | Unit day states; database schedule test; e2e scenario B |
| 13 | Upcoming accepted bookings on the provider's dashboard | COMPLETED | e2e scenario B |
| 14 | Questions to the provider before booking | COMPLETED | Database, live and e2e |
| 15 | Recorded attendance after a booking | COMPLETED | Database; `attendance.spec.ts` |

## Checkpoint 6: Verification, reports and notifications

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Provider statements kept apart from Platform Verified, in the data and on every page | COMPLETED | Database: providers can't write verification columns; e2e scenario C |
| 2 | Verification request with checklist, saved drafts and submission rules | COMPLETED | Database, live and e2e |
| 3 | Private evidence (photos, PDF), opened by short-lived links | COMPLETED | Live: other accounts and visitors are refused; e2e |
| 4 | Administrator review: approve with expiry, request changes, reject, remove | COMPLETED (approve, changes) · TESTED (reject, remove, expiry) | e2e scenario C; database tests |
| 5 | Badge disappears when a claim changes or the period ends | COMPLETED (change) · TESTED (expiry) | e2e; database |
| 6 | Reports about listings and bookings, with status, reply and confidential notes | COMPLETED | Database, live, e2e scenario D |
| 7 | Notifications for bookings, enquiries, listings, verification, reports, organisations and accounts | COMPLETED | Database: none when the event fails; checked on screen in the scenarios |

## Checkpoint 7: Administration

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Access: role granted outside the app; checked on the server and in the database | COMPLETED | Live; `admin.spec.ts` opens every address as a visitor and as an ordinary user |
| 2 | Overview and analytics from the database | COMPLETED | Database test compares the figures with the tables; e2e opens the pages |
| 3 | Listing approval that providers can't skip | COMPLETED | Database, live, e2e scenario A |
| 4 | Verification and report queues | COMPLETED | e2e scenarios C and D |
| 5 | Users: search, details, restrict and restore | COMPLETED | Database, live, e2e |
| 6 | Organisations: review and verification | COMPLETED | Database; e2e scenario E |
| 7 | Settings: space types, activities, low-cost limits, checklist | COMPLETED | Database; e2e saves the forms |
| 8 | Audit log, unchangeable through the app | COMPLETED | Database; e2e opens the page |

## Checkpoint 8: Testing, security and deployment preparation

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Unit, database, live and browser tests | COMPLETED | [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) |
| 2 | A complete workflow for each role | COMPLETED | Scenarios A–E |
| 3 | Security review | COMPLETED | [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md) |
| 4 | Behaviour when the database is slow or can't be reached | COMPLETED (dropped connections) · TESTED (time limits) | Unit tests; dropped connections repaired in the final browser run |
| 5 | Production build, headers, error pages, smoke test | COMPLETED (locally) | Build and smoke test on the production build |
| 6 | Deployment guide, backup script | IMPLEMENTED | [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) |
| 7 | Deployment | NOT STARTED | Needs the owner's approval, Vercel account and email service |
| 8 | Mobile readiness: read-only API and guide, no mobile code | COMPLETED | `navigation.spec.ts` checks the API; [guide](docs/FUTURE_MOBILE_APP_READINESS.md) |

## Community Impact

| Item | Status | Evidence |
| --- | --- | --- |
| Four totals from recorded facts, never expected attendance | COMPLETED | Database; `attendance.spec.ts`; [definitions](docs/BOOKING_WORKFLOW.md#7-community-impact-figures) |

## Final acceptance checklist

| Requirement | Result |
| --- | --- |
| Checkpoints 1–5 still work | Yes: their tests pass on this version |
| Student feedback implemented; pages have different compositions; meaningful images | Yes. The look was reviewed in screenshots, not by the students. |
| Space pages, calendar and booking actions work | Yes |
| Community Impact uses real data | Yes |
| Verification workflow, checklist and separate badges | Yes |
| Reports, notifications and upcoming bookings | Yes |
| Administrator sign-in, dashboard, approvals, verification, users, organisations, audit log, real statistics | Yes |
| Migrations applied; storage policies set; Row Level Security tested | Yes, on the hosted project |
| Conflicting bookings prevented | Yes, including simultaneous acceptance |
| Every role tested | Yes: visitor, seeker, provider, organisation member and representative, administrator, restricted account |
| Signing out and password reset work, with no session coming back | Yes: [scenarios A–H](docs/AUTHENTICATION_SESSION_FIX.md#required-scenarios). Email delivery is not tested. |
| Community hall logo everywhere; navigation, spacing, typography and open layouts | Yes, reviewed in screenshots |
| Automated tests pass; production build works | Yes: [latest results](docs/TESTING_REPORT.md#latest-results-29-dec-2026) |
| Deployment instructions and mobile readiness documented | Yes |
| No critical unresolved errors | None known |
| Deployed and checked on real phones | **No** |

## Student feedback: bug fixes and UI/UX redesign

Details, root causes and evidence: [docs/STUDENT_FEEDBACK_IMPLEMENTATION.md](docs/STUDENT_FEEDBACK_IMPLEMENTATION.md).

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Signed-in users can reach organisation registration; login and register still work signed out | COMPLETED | Unit `navigation.test.ts`; e2e: `/register?as=organization` opens the form, organisation created |
| 2 | Footer links each go to their own destination | COMPLETED | Unit; e2e, signed out and signed in |
| 3 | Real sign-out from the account menu, mobile menu, dashboard and footer; header updates | COMPLETED | e2e: four entry points; protected pages locked afterwards |
| 4 | Women-Friendly filters: every applied filter is a removable chip, URL sync, Clear all, no hidden filters | COMPLETED | Unit `discovery.test.ts`; e2e chips test; legacy `?collection=` redirect |
| 5 | One accessible control per facility, privacy and security option | COMPLETED | e2e DOM assertions (no `role="checkbox"`, no hidden inputs); manual DOM count 23/17/6/7 |
| 6 | "Other activities" shown once | COMPLETED | Unit `taxonomy.test.ts`; e2e (filters and form) |
| 7 | Grouped activity taxonomy shared by the form, filters, space page and booking form | COMPLETED | Unit; database tests for the new values; migration applied remotely; e2e: stored and shown grouped |
| 8 | One List a Space route, with owner-role onboarding | COMPLETED | Unit; e2e: one-click Space Owner, then the form |
| 9 | Dashboard shows every role and the organisations represented | COMPLETED | e2e: one, two and three roles, "Representing …" |
| 10 | Consistent page names, British spelling, shared search placeholders | COMPLETED | Unit (page names); e2e uses the new names |
| D1 | Homepage: asymmetric hero with licensed photos, search first, editorial categories, "Spaces That Empower Women" | COMPLETED | e2e homepage test; screenshots at three widths |
| D2 | Brand palette as tokens, DM Serif Display and DM Sans, reduced radius, photo credits page | IMPLEMENTED | Screenshots; no automated visual regression tests |
| D3 | Forms, dashboards, empty, loading and mobile states | IMPLEMENTED | Screenshots and e2e flows; physical devices not yet tested |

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
- **Approval applies to new listings.** The listing that was already public stayed public and is queued for review.
- **Verification evidence is in its own private bucket.** Organisations are verified from their profile, without document uploads.
- **Single sources of truth for the interface** (student feedback). These modules are the only places those definitions live:
  - `lib/navigation.ts`: routes, page names and routing helpers;
  - `lib/taxonomy.ts`: activity groups and space types;
  - `features/discovery/presets.ts`: curated Explore views;
  - `styles/globals.css`: brand tokens.
- **Native form controls inside forms.** Radix checkboxes, switches, radios and selects render a hidden duplicate input inside a `<form>`, so forms use the styled native controls in `components/ui/native-controls.tsx`.
- **Changing the password signs out every device**, this one included.
- **Sign-out ends this browser's session** (`scope: "local"`). If Supabase Auth can't be reached, the auth cookies are deleted anyway.
- **Photographs** are CC BY 2.0 and credited on `/credits`.

## Known limitations and next steps

- **Supabase Auth URL configuration and email templates.** These must be set in the dashboard by the project owner (see [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md)). Until then, confirmation links point to the project's default Site URL.
- **Custom SMTP.** Configure it before real users sign up. The built-in sender allows only a few emails per hour.
- **Photo URLs.** `space-photos` is a public bucket. A photo uploaded to a draft listing can be opened by anyone who has its exact (random) URL, though it is never listed or searchable.
- **Copied tokens.** After signing out, a copied token still works directly against the Supabase API until it expires, at most one hour.
- **Hosted database speed.** It stopped answering during two test runs on 29 Dec. Two causes of extra load were removed; a larger Supabase plan would help if it happens with real use.
- **Notifications are in-app only.** The count updates while the site is open. No emails or phone push messages are sent.
- **Names of space types and activities** can be switched on and off by an administrator, but renaming them needs a code change.
- **Hosted photo limit.** The `space-photos` bucket accepts 10 MB; the app and migrations say 5 MB. To be set by the owner.
- **Backups.** The free Supabase plan has none. `npm run db:backup` saves the records, not passwords or files.
- **Expired requests.** Expired pending requests are shown as "Expired" but stay `pending` in the database. A scheduled clean-up job could be added later.
- **Organisation registration is two steps.** It adds the representative role, then inserts the organisation. If the insert fails, the role stays without an organisation, which is harmless. A single RPC would make it atomic.
- **Visual testing.** The redesign was reviewed through screenshots in Chromium. There are no visual regression tests, and physical phones have not been tested.
