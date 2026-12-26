# Testing report

There are four test layers. Each one runs against something more real than the one before it.

| Layer | Command | Runs against | Tests | Network |
| --- | --- | --- | --- | --- |
| Unit | `npm run test:unit` | Pure TypeScript | 126 | No |
| Database | `npm run test:db` | A temporary PostgreSQL 17 with every migration applied | 122 | No |
| Live API | `npm run test:live` | The hosted Supabase project (Auth, PostgREST, RLS, Storage) | 38 | Yes |
| Browser (e2e) | `npm run test:e2e` | The production build of the app plus the hosted project, in Chromium | 29 | Yes |

`npm test` runs the two offline layers. Other checks:

```bash
npm run typecheck    # TypeScript (frontend and tooling)
npm run lint         # ESLint (frontend and tooling)
npm run build        # production build
npm run db:verify    # apply every migration to a fresh database
npm run db:inspect   # read-only health report of the hosted database
npm run smoke -- <url>   # read-only check of a running site
```

**Shorter runs.** The database tests can be split over several terminals, each with its own port: `TEST_DB_PORT=54331 node scripts/vitest.mjs run --project db --shard=1/3`, and so on. Each live file can also run on its own: `node scripts/vitest.mjs run --project live bookings`. The browser files already run side by side (6 workers; change with `E2E_WORKERS`).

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

### Database tests: [`tests/integration/db/`](../tests/integration/db) (122)

| File | Tests | Covers |
| --- | --- | --- |
| `auth-roles.test.ts` | 12 | See below |
| `organizations.test.ts` | 10 | See below |
| `spaces-storage.test.ts` | 17 | See below |
| `search.test.ts` | 16 | See below |
| `bookings.test.ts` | 33 | See below |
| `moderation.test.ts` | 14 | Listing approval that cannot be skipped, "changed since review", removal, switched-off types, account restriction, audit log, administrator functions, user search, statistics, organisation verification |
| `verification-reports.test.ts` | 20 | Women-focused verification from request to expiry, evidence privacy, reports and notes, daily limits, notifications (including none when an event fails), enquiries, recorded attendance and Community Impact, pending times, private addresses in search, file clean-up |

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
- A manager who is removed loses access to the organisation and its unpublished spaces.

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
- **Also:** the same time in two different spaces, pending requests that hold nothing, midnight, and spaces in other time zones.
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

### Live API tests: [`tests/integration/live/`](../tests/integration/live) (38)

| File | Tests | Covers |
| --- | --- | --- |
| `auth.live.test.ts` | 7 | See below |
| `spaces-storage.live.test.ts` | 11 | See below |
| `bookings.live.test.ts` | 9 | See below |
| `organizations-favorites.live.test.ts` | 5 | See below |
| `moderation.live.test.ts` | 6 | Approval, verification with private evidence, confidential reports, enquiries, account restriction, and refusal of all administration to others |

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

### Browser tests (e2e): [`tests/e2e/`](../tests/e2e) (29)

The tests run against `next start` on port 3100 with the real Supabase project. Seven temporary accounts are used:

- an owner, a seeker and an organisation representative;
- an admin granted out-of-band;
- a "newcomer" account that only the role-changing tests use, so the others keep their original roles;
- a member who joins an organisation;
- an owner whose account is restricted and restored.

Each role's main workflow is one scenario:

| Scenario | Spec | Steps |
| --- | --- | --- |
| A | `owner-listing.spec.ts` | List a space with photo and times → submit → an administrator approves → public → notification |
| B | `booking-flow.spec.ts` | Search → ask a question → request → pending in the calendar → accept → address shown → booked in the calendar → cancel → free again; notifications at each step |
| C | `verification.spec.ts` | Checklist → evidence → submit → changes requested → corrected → approved → public badge → a changed claim removes it; the evidence link is refused to others |
| D | `reports.spec.ts` | Report → investigate → internal note → message the provider → resolve; the provider never sees who reported |
| E | `organisation.spec.ts` | Create an organisation → add a colleague as manager → the colleague manages its space, which was closed to them before → an administrator verifies the organisation → public page |

| Spec | Covers |
| --- | --- |
| `auth.spec.ts` (5) | See below |
| `owner-listing.spec.ts` (1) | Create, submit and approve a space through the form, picking activities from three groups with native checkboxes; upload a photo; add availability slots. The public page shows the city but not the street address, and the activities appear under their groups. |
| `booking-flow.spec.ts` (1) | See below |
| `favorites.spec.ts` (1) | Save a space (confirmed by the server); it appears in `/dashboard/favorites` |
| `student-feedback.spec.ts` (10) | See below |
| `admin.spec.ts` (4) | Every administration page is closed to visitors and ordinary accounts; an administrator can open them all; restricting and restoring an account; saving settings |
| `attendance.spec.ts` (1) | Recorded attendance counts towards Community Impact, expected attendance does not |
| `navigation.spec.ts` (3) | Active section on nested pages; main pages fit a phone screen without script errors; the read-only API never returns the exact address |

**`auth.spec.ts`**

- Registration offers exactly 3 account types and no admin type.
- Client-side validation messages appear.
- A wrong password shows "Incorrect email or password."
- A protected page redirects to sign-in and returns there afterwards.
- Signed-in users opening an auth page go to the requested page, query string included. A non-same-site `next` falls back to `/dashboard`.
- The dashboard greets the user by name.
- Sign-out from the account menu ends the session, and the header switches to the signed-out state.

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

### Unit tests: [`tests/unit/`](../tests/unit) (126)

| File | Tests | Covers |
| --- | --- | --- |
| `schedule.test.ts` | 7 | Time-window arithmetic: merging, subtracting, free windows per date, start and end options, "not before now" |
| `validation.test.ts` | 25 | The open-redirect guard (`safeNextPath`); sign-up never accepts `admin`; password rules; booking, space and availability form validation; parsing of untrusted `/explore` URL params; legacy `?collection=` links become explicit filters, and no filter is ever added behind the scenes; mapping filters to RPC arguments |
| `navigation.test.ts` | 16 | List a Space and Register an Organisation routing, signed in and signed out; distinct footer destinations; what signed-in visitors see on auth pages; page names and spelling |
| `taxonomy.test.ts` | 10 | Every database activity and space type is in exactly one group or homepage collection; one "Other activities"; no duplicate labels; the requested groups; existing values still valid |
| `checkpoints.test.ts` | 32 | Active navigation, calendar day states, notification links, verification expiry, and the forms for reports, verification, listings, organisations and settings |
| `resilient-fetch.test.ts` | 18 | Time limits, and which requests may be repeated after a dropped connection (reads and sign-in) and which never are (bookings, decisions, any other change) |
| `discovery.test.ts` | 18 | Curated views put every filter in the URL, and the query receives exactly those; page titles; applied-filter chips (one per filter, remove only that filter, whole-group chip, women tone); Clear all; paging reset |

## Latest results (26 Dec 2026)

| Check | Result |
| --- | --- |
| Unit | **126/126 passed** |
| Database | **122/122 passed** |
| Live API (hosted project) | **38/38 passed** |
| Browser (production build, hosted project) | **29/29 passed** in 3.7 min |
| `npm run typecheck`, `npm run lint`, `npm run build` | Pass |
| `npm run smoke` on the local production build | 12/12 checks passed |
| `npm run db:inspect` (hosted) | 16 migrations applied; all checks passed |
| Types from the hosted database | Identical to the committed types |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Test data left on the hosted project | None; the existing listing is unchanged |

**About the browser result.** The three full runs before it had 4, 1 and 2 failures. The causes and fixes are below. In the final run the server repaired two dropped connections on its own.

**Speed of the hosted database.** During the final run Supabase was checked every few seconds. It took between 1 and 3 seconds in 16 of 82 checks, while another website always answered quickly. Expect slow moments under load on the current Supabase plan. If a run fails with "could not reach", run it again and look for `[supabase]` lines in its output.

### Issues found by these tests and fixed

**Final phase (26 Dec 2026)**

- **Dropped connections were shown as facts.** In a full browser run, 4 of 29 tests failed. The network had closed idle connections to Supabase (`ECONNRESET`). The calendar then looked empty, sign-in gave a vague message, and a listing could have shown "Page not found". Reads and sign-in are now repeated, a read that still fails is an error with "Try again", and the reason is logged. Changes such as bookings are never sent twice.
- **Requests had no time limit.** When Supabase stalled, a button could stay disabled for minutes. A read now stops after 8 seconds and is tried again; a change stops after 20 seconds with a message.
- **One test read the calendar too early.** It looked for "Cancelled", which also matched the dialog's own sentence. The check is now exact.
- **The administrator's organisations page failed** with "permission denied", because counting needed private columns. It now reads ids.
- **The new API returned hidden listings to their owner.** It now returns public ones only.
- **`vitest` failed in folders opened as `d:\`** (lower case). The npm scripts use a wrapper.

**Earlier phases**

- **Student feedback run (23 Dec 2026):** one e2e failure, and it was in the test, not the app. The listing form's sections are now labelled regions, so `getByLabel("City")` also matched the section "Capa**city** & use". The test now matches the label exactly.

- **A space's street address was readable through the public API.** Fixed in migration `…000900_space_location_privacy` with column privileges and `get_space_location()`.
- **Two e2e tests were flaky, and both were test races, not app bugs:**
  - The favourites test navigated away before the optimistic "Saved" state was confirmed by the server. It now waits for the confirmation toast.
  - The photo test attached a file before the page had hydrated. It now waits for the page to settle.

## Not tested automatically

1. **Email links.** After setting the Auth URL configuration (see [SUPABASE_SETUP.md](SUPABASE_SETUP.md)), register with a real inbox. Check the confirmation link and the "Forgot password" link.
2. **Real phones.** Layouts are checked in Chromium at phone size, not on physical iPhones or Android phones, and not in Safari or Firefox.
3. **Screen readers.** Labels, keyboard use and headings were considered in the code; no test with a screen reader was done.
4. **Load.** No test with many simultaneous visitors was done.
5. **The deployed site.** Nothing is deployed yet. Use the smoke test and the checklist in the [deployment guide](DEPLOYMENT_GUIDE.md#6-check-the-live-site).
