# Testing

There are four test layers. Each one runs against something more real than the one before it.

| Layer | Command | Runs against | Tests | Network |
| --- | --- | --- | --- | --- |
| Unit | `npm run test:unit` | Pure TypeScript | 76 | No |
| Database | `npm run test:db` | A temporary PostgreSQL 17 with every migration applied | 83 | No |
| Live API | `npm run test:live` | The hosted Supabase project (Auth, PostgREST, RLS, Storage) | 32 | Yes |
| Browser (e2e) | `npm run test:e2e` | The production build of the app plus the hosted project, in Chromium | 19 | Yes |

`npm test` runs the two offline layers. Other checks:

```bash
npm run typecheck    # TypeScript (frontend and tooling)
npm run lint         # ESLint (frontend and tooling)
npm run build        # production build
npm run db:verify    # apply every migration to a fresh database
npm run db:inspect   # read-only health report of the hosted database
```

## Test data and privacy

- **Offline tests.** The unit and database tests never touch the network or the hosted project.
- **Live and e2e accounts.** These tests create **temporary accounts** with the Supabase admin API:
  - Addresses start with `cs-live-test-` and use the reserved domain `example.com`.
  - Accounts are created already confirmed, so **no emails are sent**.
  - Each test uses its own accounts, spaces and bookings. No real user data is read or changed.
- **Clean-up after every run.** All rows and files belonging to those accounts are deleted, then the accounts themselves:
  - Vitest's `afterAll` does this for the live tests; Playwright's `globalTeardown` does it for e2e.
  - If a run is interrupted, `npm run test:live:cleanup` removes any leftover `cs-live-test-` accounts and their data.
- **Service-role key.** It is used only to create accounts, grant the admin role to the e2e admin account, seed the e2e booking space, and clean up. Every assertion runs as a normal user with the publishable key and that user's session, or through the browser. RLS is therefore always in effect.
- **Not automated.** Submitting the real registration form isn't automated, because it would send a real confirmation email. Its validation, the sign-up trigger and the "email confirmation required" project setting are tested instead.

## How the database tests work

The database tests run against a **real PostgreSQL 17**, not mocks.

- **No Docker, no network.** The `embedded-postgres` dev dependency provides PostgreSQL binaries inside `node_modules`. Data goes to `.cache/pg-test-data` (git-ignored, safe to delete).
- **Start-up.** [`tests/integration/db/global-setup.ts`](../tests/integration/db/global-setup.ts) starts a temporary server on port 54329. It applies a small **Supabase shim** ([`supabase-shim.sql`](../tests/integration/db/supabase-shim.sql)) followed by every migration from `backend/supabase/migrations`.
- **The shim** recreates what Supabase provides: the `anon`, `authenticated` and `service_role` roles, `auth.users` and `auth.uid()`, and the `storage` schema. It deliberately grants broad default privileges, so the tests prove that the migrations' own `revoke`s work.
- **Real API roles.** [`helpers.ts`](../tests/integration/db/helpers.ts) runs every statement in a transaction with `set local role authenticated` (or `anon`) and a test user's JWT claims. This is exactly how PostgREST runs the app's queries.

## What is covered

### Database tests: [`tests/integration/db/`](../tests/integration/db) (83)

| File | Tests | Covers |
| --- | --- | --- |
| `auth-roles.test.ts` | 12 | See below |
| `organizations.test.ts` | 9 | See below |
| `spaces-storage.test.ts` | 17 | See below |
| `search.test.ts` | 16 | See below |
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
- **Grouped activity taxonomy (migration `20261223000100`):**
  - the new activities and the `training_centre` type can be stored and found by filter and by text;
  - existing values still work;
  - unknown values are refused.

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

### Live API tests: [`tests/integration/live/`](../tests/integration/live) (32)

| File | Tests | Covers |
| --- | --- | --- |
| `auth.live.test.ts` | 7 | See below |
| `spaces-storage.live.test.ts` | 11 | See below |
| `bookings.live.test.ts` | 9 | See below |
| `organizations-favorites.live.test.ts` | 5 | See below |

**`auth.live.test.ts`**

- The project requires email confirmation, and an unconfirmed account can't sign in.
- Sign-up creates the profile and roles, honouring the chosen provider role.
- `admin` in the sign-up metadata is ignored.
- Self-escalation to admin through the API is blocked.
- Profiles are invisible to anonymous visitors and strangers.
- After sign-out, access is gone.

**`spaces-storage.live.test.ts`**

- Only the owner role can list personal spaces, and only as themselves.
- The women-features row is created automatically, and owners can't verify it themselves.
- Search finds the space, including with the women filters.
- Drafts are hidden.
- Non-managers can't edit or delete a space.
- The exact address is private.
- Unpublishing and republishing work.
- A photo upload is publicly viewable (HTTP 200).
- Uploads into another owner's folder, and uploads of the wrong file type, are refused.
- Strangers can't delete photos.
- Profile photos are limited to the user's own folder.

**`bookings.live.test.ts`**

- A pending request is visible to the requester and the owner, not to strangers.
- Requests are refused outside availability, over capacity, for resources the space doesn't offer, and during blocked periods.
- Requesters can't change the status.
- Only the owner decides.
- **Concurrency:** two simultaneous overlapping accepts on the hosted database, and exactly one succeeds ("already been booked").
- The public schedule has no personal data.
- Cancelling releases the slot.
- An owner cancellation needs a reason.
- The address is shared only after acceptance.

**`organizations-favorites.live.test.ts`**

- A representative creates an organisation and becomes its owner.
- The organisation stays private until it publishes a space.
- A member added as manager can list a space for the organisation.
- Outsiders can't edit or add members.
- Favourites are private.

### Browser tests (e2e): [`tests/e2e/`](../tests/e2e) (19)

The tests run against `next start` on port 3100 with the real Supabase project. Five temporary accounts are used:

- an owner, a seeker and an organisation representative;
- an admin granted out-of-band;
- a "newcomer" account that only the role-changing tests use, so the others keep their original roles.

| Spec | Covers |
| --- | --- |
| `auth.spec.ts` (6) | See below |
| `owner-listing.spec.ts` (1) | Create and publish a space through the form, picking activities from three groups with native checkboxes; upload a photo; add availability slots. The public page shows the city but not the street address, and the activities appear under their groups. |
| `booking-flow.spec.ts` (1) | See below |
| `favorites.spec.ts` (1) | Save a space (confirmed by the server); it appears in `/dashboard/favorites` |
| `student-feedback.spec.ts` (10) | See below |

**`auth.spec.ts`**

- Registration offers exactly 3 account types and no admin type.
- Client-side validation messages appear.
- A wrong password shows "Incorrect email or password."
- A protected page redirects to sign-in and returns there afterwards.
- Signed-in users opening an auth page go to the requested page, query string included. A non-same-site `next` falls back to `/dashboard`.
- The dashboard greets the user by name.
- Sign-out from the account menu ends the session, and the header switches to the signed-out state.
- `/admin` is denied to a seeker and shown to the admin.

**`booking-flow.spec.ts`**

1. The seeker searches on `/explore` and opens the space. The address is hidden.
2. The calendar offers only open dates.
3. The seeker requests 10:00 AM to 12:00 PM, and the request shows as Pending.
4. The owner accepts in a separate browser session.
5. The seeker sees Accepted, and now the address.

**`student-feedback.spec.ts`** (regression tests for [STUDENT_FEEDBACK_IMPLEMENTATION.md](STUDENT_FEEDBACK_IMPLEMENTATION.md))

- **Footer, signed out:** Sign in, Create an account, Register an Organisation and List a Space each have their own destination.
- **Footer, signed in:** the provider links open the forms, and Sign out works.
- **Sign out** from the dashboard sidebar and from the mobile menu, at phone size. The header updates and protected pages are locked afterwards.
- **List a Space onboarding:** an account without the owner role turns it on in one click and gets the form. The form has no `role="checkbox"` or `role="radio"` buttons and no hidden inputs, each facility appears once, and "Other activities" appears once.
- **Organisation registration:** a signed-in account opening `/register?as=organization` gets the organisation form and creates an organisation. The dashboard then lists all three roles and "Representing …".
- **Explore chips:** every applied filter is a chip. Removing one updates the URL, the results and the filter panel; ticking a filter adds a chip; Clear all removes everything.
- **Explore grouping:** activities are grouped and "Other activities" appears once. Old `?collection=` links redirect to visible filters.
- **Homepage:** the hero calls to action, the required "Spaces That Empower Women" description, the four highlights, and the hero search.

Browsers are installed inside the repository at `.cache/ms-playwright` (git-ignored; run `npx playwright install chromium` once). On failure, Playwright keeps a screenshot and trace in `test-results/`.

### Unit tests: [`tests/unit/`](../tests/unit) (76)

| File | Tests | Covers |
| --- | --- | --- |
| `schedule.test.ts` | 7 | Time-window arithmetic: merging, subtracting, free windows per date, start and end options, "not before now" |
| `validation.test.ts` | 25 | The open-redirect guard (`safeNextPath`); sign-up never accepts `admin`; password rules; booking, space and availability form validation; parsing of untrusted `/explore` URL params; legacy `?collection=` links become explicit filters, and no filter is ever added behind the scenes; mapping filters to RPC arguments |
| `navigation.test.ts` | 16 | List a Space and Register an Organisation routing, signed in and signed out; distinct footer destinations; what signed-in visitors see on auth pages; page names and spelling |
| `taxonomy.test.ts` | 10 | Every database activity and space type is in exactly one group or homepage collection; one "Other activities"; no duplicate labels; the requested groups; existing values still valid |
| `discovery.test.ts` | 18 | Curated views put every filter in the URL, and the query receives exactly those; page titles; applied-filter chips (one per filter, remove only that filter, whole-group chip, women tone); Clear all; paging reset |

## Latest results (23 Dec 2026)

| Check | Result |
| --- | --- |
| `npm test` (unit and database) | 10 files, **159/159 passed** (about 85 s) |
| `npm run test:live` | 4 files, **32/32 passed** (about 95 s) |
| Playwright e2e | **19/19 passed** (about 2.8 min) on the final build. The run before it, which preceded the last visual tweaks to the space page, also passed 19/19. |
| `npm run typecheck`, `npm run lint` | Pass (frontend and tooling) |
| `npm run build` | Pass |
| `npm run db:verify` | All 10 migrations apply cleanly |
| `npm run db:inspect` (hosted) | 10 migrations applied; all checks passed |
| Remote rows left after the test runs | 0 test accounts, 0 spaces, 0 bookings, 0 organisations, 0 files |

### Issues found by these tests and fixed

- **Student feedback run (23 Dec 2026):** one e2e failure, and it was in the test, not the app. The listing form's sections are now labelled regions, so `getByLabel("City")` also matched the section "Capa**city** & use". The test now matches the label exactly.

- **A space's street address was readable through the public API.** Fixed in migration `…000900_space_location_privacy` with column privileges and `get_space_location()`.
- **Two e2e tests were flaky, and both were test races, not app bugs:**
  - The favourites test navigated away before the optimistic "Saved" state was confirmed by the server. It now waits for the confirmation toast.
  - The photo test attached a file before the page had hydrated. It now waits for the page to settle.

## Manual checks still recommended

1. **Email links.** After setting the Auth URL configuration (see [SUPABASE_SETUP.md](SUPABASE_SETUP.md)), register with a real inbox. Confirm the email link signs you in, and that the "Forgot password" link lets you set a new password.
2. **Phones.** Check the layouts on a real phone. The e2e tests run at desktop size, except the mobile-menu sign-out test.
3. **Organisation members in the browser.** Organisation creation is now covered by e2e. Adding a member by email and listing a space for the organisation through the UI are verified at API level only.
