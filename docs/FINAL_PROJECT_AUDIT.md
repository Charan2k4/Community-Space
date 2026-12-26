# Final Project Audit

Audit date: 26 December 2026. Starting point: commit `b91ddbf` on `main` (Checkpoints 1–5 plus the first round of student feedback).

The audit read the source code, all migrations and the tests, and checked the hosted Supabase project with read-only queries. It describes the project **before** the final development phase. For the current state see [PROJECT_PROGRESS.md](../PROJECT_PROGRESS.md).

## 1. Current architecture

- **Frontend:** `frontend/`, Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4, shadcn/Radix UI. Pages are server components; changes go through Server Actions.
- **Backend:** Supabase (PostgreSQL 17, Auth, Storage). The schema is in `backend/supabase/migrations/`. Business rules live in database functions, triggers and constraints, so the interface cannot bypass them.
- **Feature folders:** `frontend/src/features/{auth,availability,bookings,discovery,favorites,home,organizations,profile,spaces}`, each with `actions.ts`, `queries.ts`, `schemas.ts` and `components/`.
- **Tests:** Vitest (unit, local PostgreSQL, live Supabase) and Playwright (end to end).

## 2. Existing implemented features

Registration, sign-in, password reset; several roles per account; profiles; organisations and memberships; listing creation, editing and photos; search with filters; favourites; availability slots and blocked periods; booking requests, decisions and cancellations; dashboards; women-focused discovery; a read-only administrator overview.

## 3. Existing database resources

- **Tables (12):** profiles, user_roles, organizations, organization_members, spaces, space_photos, space_women_features, platform_settings, space_availability, space_unavailable_periods, bookings, favorites.
- **Public functions (12):** add_my_role, organisation membership (3), decide_booking, cancel_booking, get_space_schedule, is_low_cost, search_spaces, get_space_host, delete_space, get_space_location.
- **Data in the hosted project at audit time:** 1 published listing (no photos, no availability), 2 accounts. These are real records and must be preserved.

## 4. Existing Supabase Storage resources

| Bucket | Public | Purpose |
| --- | --- | --- |
| `space-photos` | Yes | Listing photos, writable by people who manage the space |
| `profile-photos` | Yes | Profile pictures, writable by the account owner |

There was no private bucket.

## 5. Existing security implementation

- Row Level Security on every table; column-level grants; `anon` and `authenticated` start from no privileges.
- Double booking prevented by an exclusion constraint on accepted bookings, plus row locks.
- `admin` can never be chosen at sign-up or self-assigned.
- Street address, PIN code and coordinates are hidden from the public API.
- The service-role key is used only by scripts and tests, never by the frontend.

## 6. Outstanding bugs found

| # | Bug | Effect | Now |
| --- | --- | --- | --- |
| 1 | Photo files were removed **after** the listing row, when the storage policy no longer recognised the owner | Files of deleted listings stayed in storage, with no error shown | Fixed |
| 2 | The location search also matched the private street address, and any part of a PIN code | An anonymous visitor could work out a private address by trying searches | Fixed |
| 3 | The main navigation did not mark Explore Spaces on listing and organisation pages | Wrong or missing active indicator | Fixed |
| 4 | Every page under `/dashboard/spaces/[id]` used its own heading rules | Inconsistent hierarchy | Fixed |

## 7. Missing functionality

Everything in this list has since been added; [PROJECT_PROGRESS.md](../PROJECT_PROGRESS.md) has the status of each item.

Women-focused verification; reports and complaints; notifications; listing approval (providers published their own listings); user, organisation and category management; audit log; analytics; account restriction; recorded attendance; community impact; a visual calendar with pending requests; enquiries; versioned API routes.

## 8. Student feedback requiring implementation

Implemented; see the [second round of feedback](STUDENT_FEEDBACK_IMPLEMENTATION.md#second-round-of-feedback-26-december-2026).

Varied page compositions, full-width photographs, a better hero, less empty space; featured listings and stories about who uses shared spaces; a compact footer; correct active navigation everywhere; fewer icons; a fuller space page with clear booking and enquiry actions; an availability calendar; a community impact section.

## 9. Risks and technical debt

All of these still apply.

- The hosted `space-photos` bucket accepts 10 MB files, while the migration, documentation and app all say 5 MB. The app still enforces 5 MB in the browser. Not changed; needs the owner's decision.
- A root `.env.local` duplicates secrets that nothing reads. It is git-ignored. Not deleted; needs the owner's decision.
- The approval workflow changes what "Publish" means, so the database migrations and this version of the application must be released together.
- Default Next.js sample images remained in `frontend/public`.
- The free Supabase plan has no automatic daily backups and a low built-in email limit (see the [deployment guide](DEPLOYMENT_GUIDE.md)).

## 10. Recommended implementation sequence

1. Database: additive migrations, tested locally, with existing public listings kept public.
2. Shared foundations: navigation logic, labels, notifications.
3. Checkpoint 6: verification, reports, notifications, enquiries.
4. Checkpoint 7: administration.
5. Calendar, recorded attendance, community impact.
6. Homepage, footer and space page.
7. Checkpoint 8: full testing, security review, deployment preparation.
