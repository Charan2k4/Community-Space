# Testing

```bash
npm test             # everything (unit and database)
npm run test:unit    # fast: pure logic and validation
npm run test:db      # database: RLS, booking engine, concurrency, search, storage
npm run db:verify    # apply every migration to a fresh database and report errors
npm run typecheck    # TypeScript
npm run lint         # ESLint
npm run build        # production build (also type-checks)
```

## How the database tests work

The database tests run against a **real PostgreSQL 17**, not mocks.

- **No Docker, no network.** The `embedded-postgres` dev dependency provides PostgreSQL binaries inside `node_modules`. Data goes to `.cache/pg-test-data` (git-ignored, safe to delete).
- **Start-up.** [`tests/db/global-setup.ts`](../tests/db/global-setup.ts) starts a temporary server on port 54329. It then applies a small **Supabase shim** ([`tests/db/supabase-shim.sql`](../tests/db/supabase-shim.sql)) followed by **every migration**, in order.
- **The shim** recreates what Supabase provides:
  - the `anon`, `authenticated` and `service_role` roles
  - `auth.users` and `auth.uid()`
  - the `storage` schema

  It deliberately grants broad default privileges, so the tests prove that the migrations' own `revoke`s work.
- **Real API roles.** Each test acts as a real API role. [`tests/db/helpers.ts`](../tests/db/helpers.ts) runs every statement in a transaction with `set local role authenticated` (or `anon`) and the JWT claims of a test user. This is exactly how PostgREST runs queries for the app, so RLS, column grants and triggers are all exercised.
- **Isolated data.** Every test creates its own users and spaces with random emails. Nothing touches the hosted Supabase project or real user data.

## What is covered (112 tests)

### Database ([`tests/db/`](../tests/db))

| File | Tests | Covers |
| --- | --- | --- |
| `auth-roles.test.ts` | 12 | See below |
| `organizations.test.ts` | 9 | See below |
| `spaces-storage.test.ts` | 17 | See below |
| `search.test.ts` | 14 | See below |
| `bookings.test.ts` | 29 | See below |

**`auth-roles.test.ts`**

- The sign-up trigger creates a profile and the seeker role.
- An owner or representative can be chosen at sign-up. `admin` in the sign-up metadata is ignored.
- Profile visibility rules hold.
- Users can't insert roles, can't call `add_my_role('admin')`, and can't edit another profile or protected columns.

**`organizations.test.ts`**

- Only representatives can create organisations, and the creator becomes owner.
- Organisations are private until they publish a space.
- Only owners and admins can edit.
- Only organisation admins can add members, and the last owner can't leave.
- Members can't see other organisations' members.
- Managers can manage the organisation's listings; members and strangers can't.
- A personal listing can't be attached to an organisation you don't manage.

**`spaces-storage.test.ts`**

- The owner role is required for personal listings, and nobody can list on someone else's behalf.
- Drafts are visible only to their managers.
- Unauthorised users can't update or delete a space.
- Pricing consistency is enforced, and deleting a space with history archives it.
- Women-feature rules hold: women-only implies women-friendly, verification is admin-only, and changing the claims resets the verification status.
- Photo limits and the storage path policy hold for both buckets.
- Favourites work.
- **Location privacy:**
  - the address and coordinates aren't selectable through the API
  - `get_space_location()` returns them only to managers, admins and requesters with an accepted booking

**`search.test.ts`**

- Only published spaces are returned, using full-text and location search.
- Category, purpose, facility and capacity filters work, and so does availability on a date.
- The free, discounted, low-cost and paid tiers work, including the configurable thresholds.
- The women-focused filters work, alone and combined with other filters.
- Sorting and paging run in the database.
- LIKE wildcards in the query are treated literally.
- The first photo is returned as the cover.

**`bookings.test.ts`**

- **Requests:** a valid request is created; requests are refused for past dates, inverted or short times, outside availability, blocked times, over capacity, unknown resources, unpublished spaces and your own space, and when they would overlap your own pending request.
- **Decisions:**
  - Accept and reject work, with a response and a decision timestamp.
  - Acceptance is refused when the time was blocked after the request, when the space was unpublished or its capacity reduced, or when the time has passed.
  - Unauthorised users can't decide.
  - Organisation managers can decide for organisation spaces; plain members can't.
- **Concurrency:**
  - Two simultaneous accepts of overlapping requests: exactly one succeeds.
  - A deterministic lock-wait test proves the second transaction waits, then fails cleanly.
  - The exclusion constraint is shown to be the final backstop (`23P01`).
- **Cancellation:** both sides can cancel, the rules for each are enforced, and cancelling releases the slot for a new booking.
- **Availability protection:** availability that has accepted bookings is protected.
- **Privacy:** the public schedule doesn't leak personal data. Profile contact visibility follows the booking relationship, and requesters keep access to their booking history.

### Unit ([`src/**/*.test.ts`](../src))

| File | Tests | Covers |
| --- | --- | --- |
| `src/lib/schedule.test.ts` | 7 | Time-window arithmetic: merging, subtracting, free windows per date, start and end options, "not before now" |
| `src/features/validation.test.ts` | 24 | The open-redirect guard (`safeNextPath`); sign-up never accepts `admin`; password rules; booking, space and availability form validation; parsing of untrusted `/explore` URL params; collection presets; mapping filters to RPC arguments |

## Latest results

Run on 22 Dec 2026:

```
Test Files  7 passed (7)
     Tests  112 passed (112)
```

- `npm run typecheck`, `npm run lint` and `npm run build` pass. The build compiles 29 routes.
- `npm run db:verify` applies all 9 migrations cleanly.

### Smoke test

A smoke test of the production server (`next start`) gave:

- **Every public and auth page renders.**
- **Protected pages redirect** to `/login?next=…`.
- **Unknown IDs** show the not-found page.
- **The hosted project isn't migrated yet.** Queries that need its tables fail, and the pages fall back to empty states without crashing.

## Not yet tested

These need the migrations applied to the hosted Supabase project first (see the README, step 4):

- **End-to-end browser tests** (Playwright is installed but no suites are written yet):
  - sign-up with email confirmation
  - listing a space with photo upload to Supabase Storage
  - requesting a booking and accepting it
- **Live checks against Supabase Auth and Storage.** The database tests cover the same rules at the SQL level, but not the hosted services themselves.

**Suggested manual test pass after `npm run db:push -- --apply`:**

1. Register as a seeker, a space owner and an organisation representative (three accounts). Confirm each email.
2. As the owner, list a space, upload photos, add availability for next week, and publish.
3. As the seeker, find the space with search and filters, and request a time.
4. As the owner, accept the request. Check that the seeker now sees the address and the owner's contact details.
5. Try requesting the same time again and check that it isn't offered.
6. Cancel the booking and check that the time slot is offered again.
7. As the representative, create an organisation, add the owner as a manager, and list a space under the organisation.
8. Run `npm run admin:grant -- <your email>` and open `/admin`.
