# Student feedback: bug fixes and UI/UX redesign

_December 2026._ This report covers the student feedback on the Community Space-Sharing Platform. It has two parts: functional bug fixes and a UI/UX redesign. For each item it records:

- what was reported;
- why it happened;
- what changed;
- how each change was verified.

Every change keeps the existing architecture: Next.js App Router, Server Actions and Supabase with Row Level Security (RLS). Nothing was rebuilt, no mock data was added, and no dependency was added.

Status values are the ones used in [PROJECT_PROGRESS.md](../PROJECT_PROGRESS.md):

- **IMPLEMENTED:** builds and renders.
- **TESTED:** covered by automated unit or database tests.
- **COMPLETED:** also verified in a browser against the hosted Supabase project.

---

## 1. Original feedback

**Functional bugs**

1. Signed-in users trying to register an organisation were sent away from the registration and login pages.
2. Several footer links led to the same page.
3. The account menu was hard to use and sign-out was unreliable, especially on phones.
4. Women-Friendly filters: some applied filters were not visible, and removing one did not update the results.
5. Facility and privacy/security options appeared twice (a button and a checkbox for the same option).
6. "Other activities" appeared twice in the Explore filters.
7. Activities were not organised into the requested groups (General, Women-focused, NGO and community programmes), and the form and the filters used different lists.
8. "List a Space" behaved differently depending on where it was clicked, and accounts without the owner role hit a dead end.
9. The dashboard did not show the account's real roles or the organisations it represents.
10. Page and button names were inconsistent (for example "Explore spaces", "Browse spaces" and "Explore all"), with mixed "organization" and "organisation" spellings and different search placeholders.

**Design**

- Homepage:
  - an asymmetric hero with real, licensed photos;
  - search immediately available;
  - Explore Spaces and List a Space calls to action;
  - editorial category cards;
  - a "Spaces That Empower Women" section that is not entirely pink.
- Brand palette as design tokens:
  - Deep Green #086B58, Soft Sage #E5F0E9, Warm Ivory #F7F4EC;
  - Muted Berry #A64D69, Soft Blush #F4E6E9, Warm Terracotta #B87554.
- Fonts: DM Serif Display for headings and section titles, DM Sans for everything else.
- Fewer rounded cards, photographs instead of illustrations, and no floating badges.
- Better forms, dashboards, empty and loading states, mobile layouts and accessibility.

## 2. Issues identified

| # | Issue | Where it showed |
| --- | --- | --- |
| 1 | Signed-in users could not open `/register?as=organization` or `/login`; the organisation and listing forms showed "Access denied" to accounts without the matching role | Footer, homepage, register tabs |
| 2 | For signed-in users, "Sign in", "Create an account", "List your space" and "Register an organization" all ended on the dashboard | Footer |
| 3 | Sign-out was only in the avatar menu (none in the mobile menu or dashboard), needed JavaScript, and failed silently | Header, mobile, dashboard |
| 4 | Collection links (`?collection=women`) added filters the page did not show; filter checkboxes kept stale state after navigation; no list of applied filters | Explore Spaces |
| 5 | Each facility (17), privacy (6) and security (7) option existed twice in the page | List a Space form, Explore filters, booking form |
| 6 | "Other activities" shown twice | Explore filters |
| 7 | Activity lists defined separately in several components; five requested activities had no stored value | Form, filters, space page, booking form |
| 8 | "List a Space" linked to `/register?as=owner` in some places and `/dashboard/spaces/new` in others; non-owners saw "Access denied" | Header, footer, homepage, dashboard |
| 9 | The dashboard hid the seeker role, used old role names and did not list represented organisations | Dashboard |
| 10 | Inconsistent page names, spelling and placeholders | Whole interface |

## 3. Root causes

1. **Auth redirects.** [`lib/supabase/proxy.ts`](../frontend/src/lib/supabase/proxy.ts) treated `/login`, `/register` and `/forgot-password` as guest-only and redirected every signed-in visitor to the dashboard. That included visitors following "Register an organisation".
   - [`dashboard/organizations/new`](../frontend/src/app/dashboard/organizations/new/page.tsx) and [`dashboard/spaces/new`](../frontend/src/app/dashboard/spaces/new/page.tsx) then rendered `AccessDenied` for accounts without the representative or owner role, with no way to get that role.
2. **Footer.** The footer was static and not session-aware. Its account and provider links pointed at guest-only pages, so for signed-in users the redirect in (1) sent four different links to the same dashboard.
3. **Sign-out.**
   - The only sign-out was an avatar-menu item that ran the action from client code, so it did nothing before the page's JavaScript loaded and gave no feedback when it failed.
   - The mobile menu had no sign-out at all.
   - On phones the toast area sat over the header and could intercept taps on the account button.
   - `supabase.auth.signOut()` keeps the session if the Auth server cannot be reached.
4. **Filters.**
   - `applyCollection()` quietly added `women_friendly`, activities and price tiers to the database query for `?collection=` links, but nothing showed those filters as selected.
   - The filter checkboxes were uncontrolled (`defaultChecked`), so after a client-side navigation they kept their old state.
   - No component listed the applied filters.
5. **Duplicate options.** Radix `Checkbox`, `Switch`, `RadioGroup` and `Select` render a hidden "bubble" `<input>` when placed inside a `<form>`, so each option existed as a `<button role="checkbox">` and again as a hidden input. Assistive technology, browser autofill and test tools could see both.
6. **"Other activities".** It was both the title of a filter group and an option inside it.
7. **Taxonomy.** Activity labels and groupings were hard-coded separately in the form, the filters, the booking form and the space page. Five requested activities were missing from the database enum: women's networking, NGO workshops, community outreach, social awareness and incubator/mentoring. The homepage "Training Centres" category had no value either.
8. **List a Space.** Each component built its own link, and the listing page had no path for accounts without the owner role.
9. **Dashboard roles.** The page description filtered out `seeker`, so a seeker who was also an owner saw only one role. It used older role names and never queried organisation memberships.
10. **Naming.** Labels were typed separately in each component.

## 4. Changes made

### Shared foundations (single sources of truth)

| Module | Purpose |
| --- | --- |
| [`lib/navigation.ts`](../frontend/src/lib/navigation.ts) | Routes, page names (Title Case), account action labels (sentence case), search copy, and the routing helpers `listSpaceHref`, `registerOrganisationHref`, `myRequestsHref`, `signedInAuthRedirect` and `safeNextPath` |
| [`lib/taxonomy.ts`](../frontend/src/lib/taxonomy.ts) | The grouped activity taxonomy, activity labels, space-type labels and the 8 homepage space-type collections. A compile-time check and a unit test fail if a database value is not in exactly one group. |
| [`features/discovery/presets.ts`](../frontend/src/features/discovery/presets.ts) | Curated Explore Spaces views (Women-Friendly, Women-Only, Women-Led Providers, NGOs Working with Women, Free and Low-Cost). Each one is only a link with explicit filters. |
| [`components/ui/native-controls.tsx`](../frontend/src/components/ui/native-controls.tsx) | Styled native checkbox, radio, switch and select: one real control per option |
| [`components/common/role-badges.tsx`](../frontend/src/components/common/role-badges.tsx) | The account's real roles, read from `user_roles` on the server |

### Bug fixes

1. **Login and registration.**
   - The proxy now uses `signedInAuthRedirect()`:
     - `/register?as=organization` opens the organisation form;
     - `/register?as=owner` opens the listing form;
     - a `next` parameter continues to that (same-site) page;
     - otherwise the login and register pages show a "You're already signed in" panel with the account's roles and links.
   - Signed-out registration and login are unchanged.
   - The organisation form is open to every signed-in account. `createOrganization` adds the representative role through the existing `add_my_role` RPC, which refuses `admin`, then inserts the organisation under RLS.
2. **Footer.** The footer is session-aware and every link uses the shared helpers.
   - Signed out:
     - Sign in → `/login`;
     - Create an account → `/register`;
     - Register an Organisation → organisation sign-up, then the organisation form;
     - List a Space → owner sign-up, then the listing form.
   - Signed in: the provider links open the forms directly, and Sign in and Create an account are replaced by Dashboard, Profile & Roles and Sign out.
3. **Sign-out.**
   - Sign-out is now a real form post to the `signOut` Server Action in the footer, the mobile menu and the dashboard (sidebar on desktop, chips on phones), so it works before JavaScript loads.
   - In the avatar menu it is a menu item that shows an error if it fails.
   - The action ends the Supabase session for this browser (`scope: "local"`). If Supabase Auth cannot be reached, it deletes the auth cookies itself. It then refreshes the layout cache and redirects to the homepage, so the header switches to the signed-out state at once.
   - The account button now shows the avatar, first name and a chevron, and is labelled "Open account menu for {name}".
   - Toasts are offset below the header on desktop and phones.
4. **Women-Friendly filters.**
   - `applyCollection()` was removed. The database receives exactly the filters in the URL.
   - Old `?collection=` links are redirected (HTTP 307 in the proxy) to the equivalent explicit filters.
   - The filter panel is controlled and re-syncs from the URL after every navigation. On desktop it applies changes immediately; on phones it applies them when you press Apply.
   - Above the results, every applied filter is a removable chip (women-focused chips in berry). Removing a chip removes only that filter. "Clear all" appears when two or more filters are applied and keeps the search text and sort order.
   - A fully selected activity group shows as one chip, for example "All women-focused activities".
5. **Duplicate options.**
   - The List a Space form, booking request form, organisation form and register form now use native controls, so there is exactly one control per option. This covers activities, facilities, privacy, security, pricing type, switches and selects.
   - Radix selects remain only outside forms (Explore sort, availability time pickers, member roles), where they render no hidden inputs.
6. **"Other activities".** It is now an option only, shown once.
7. **Activity taxonomy.** A single grouped taxonomy is used by the listing form, the Explore filters, the space page ("Suitable for", grouped), the booking form (grouped options) and the curated views:

   | Group | Activities |
   | --- | --- |
   | General community activities | Community meetings, Educational workshops, Training programmes, Classes and tutoring, Cultural activities, Community events, Networking events, Sports and fitness, Co-working, Exhibitions, Other activities |
   | Women-focused activities | Skill development, Financial literacy, Vocational training, Entrepreneurship workshops, Self-help group meetings, Women's networking, Awareness programmes |
   | NGO and community programmes | NGO workshops, Community outreach, Social awareness programmes, Incubator and mentoring activities, Health camps |

   Stored values are the existing `space_purpose` enum plus five new ones (see section 7). Every existing listing keeps its values.
8. **List a Space.**
   - One helper serves the header, footer, homepage, How It Works and dashboard: signed out → owner sign-up, then the listing form; signed in → the listing form.
   - On the listing page, an account without the owner role sees a one-click "Turn on Space Owner and continue" (the existing `add_my_role` RPC) or a link to Register an Organisation. A representative with no organisation is asked where the space should be listed.
   - The database still enforces roles: RLS requires the owner role for personal listings and organisation management rights for organisation listings.
9. **Dashboard roles.**
   - The dashboard shows "Signed in as {email}", a badge for every role held (Space Seeker, Space Owner, Organisation Representative, Administrator) and "Representing {organisation} ({membership role})" for organisations the account manages.
   - The account menu, mobile menu and Profile & Roles page use the same labels. Roles are read on the server; the badges are display only.
10. **Naming.** All page names come from `PAGE_NAMES`:
    - Home, Explore Spaces, How It Works, My Requests, List a Space;
    - Women-Friendly Spaces, Women-Only Spaces;
    - Favourites, My Spaces, Booking Requests;
    - Organisations, Register an Organisation, Profile & Roles.

    Account actions use sentence case (Sign in, Sign out, Create an account). Interface text uses British spelling ("organisation", "programme"); code identifiers keep the database spelling. Both search forms use the same labels and placeholders ("Activity or space name", "City, area or PIN code"). The location search matches city, neighbourhood, state, address and PIN code.

## 5. Files changed

**New**

| File | Purpose |
| --- | --- |
| `backend/supabase/migrations/20261223000100_activity_taxonomy.sql` | Additive enum values (section 7) |
| `frontend/src/lib/navigation.ts` | Routes, names and routing helpers |
| `frontend/src/lib/taxonomy.ts` | Activity and space-type taxonomy |
| `frontend/src/features/discovery/presets.ts` | Curated Explore views and legacy-link translation |
| `frontend/src/components/ui/native-controls.tsx` | Native checkbox, radio, switch and select |
| `frontend/src/components/common/role-badges.tsx` | Role badges |
| `frontend/src/features/auth/components/signed-in-notice.tsx` | "You're already signed in" panel |
| `frontend/src/features/profile/components/activate-role-button.tsx` | One-click role activation |
| `frontend/src/features/spaces/components/list-space-onboarding.tsx` | List a Space onboarding |
| `frontend/src/features/home/components/home-hero.tsx` | Homepage hero |
| `frontend/src/features/home/components/space-type-grid.tsx` | Homepage space-type grid |
| `frontend/src/features/home/components/women-spaces-section.tsx` | "Spaces That Empower Women" section |
| `frontend/src/app/(site)/credits/page.tsx` | Photo credits page |
| `frontend/src/assets/photos/*` | 15 photographs and their credits |
| `tests/unit/navigation.test.ts` | Unit tests |
| `tests/unit/taxonomy.test.ts` | Unit tests |
| `tests/unit/discovery.test.ts` | Unit tests |
| `tests/e2e/student-feedback.spec.ts` | Browser tests |

**Changed**

- **Routing and auth:**
  - `lib/supabase/proxy.ts`
  - `features/auth/actions.ts`
  - `features/auth/schemas.ts`
  - `app/(auth)/login/page.tsx`
  - `app/(auth)/register/page.tsx`
  - `app/(auth)/layout.tsx`
- **Layout:**
  - `components/layout/site-header.tsx`
  - `components/layout/main-nav.tsx`
  - `components/layout/user-menu.tsx`
  - `components/layout/site-footer.tsx`
  - `components/layout/dashboard-nav.tsx`
  - `components/layout/logo.tsx`
  - `app/layout.tsx`
  - `app/dashboard/layout.tsx`
- **Discovery:**
  - `features/discovery/search-params.ts`
  - `features/discovery/components/explore-filters.tsx`
  - `features/discovery/components/explore-toolbar.tsx`
  - `features/discovery/components/hero-search.tsx`
  - `app/(site)/explore/page.tsx`
  - `app/(site)/explore/loading.tsx`
- **Listings and bookings:**
  - `features/spaces/components/space-form.tsx`
  - `features/spaces/components/space-card.tsx`
  - `features/spaces/components/space-photo.tsx`
  - `features/spaces/components/photo-gallery.tsx`
  - `features/spaces/components/photo-manager.tsx`
  - `features/spaces/components/women-badges.tsx`
  - `features/bookings/components/booking-request-form.tsx`
  - `features/bookings/components/booking-detail-view.tsx`
  - `features/availability/components/availability-manager.tsx`
  - `app/(site)/spaces/[id]/page.tsx`
  - `app/(site)/spaces/[id]/loading.tsx`
- **Organisations and roles:**
  - `features/organizations/actions.ts`
  - `features/organizations/schemas.ts`
  - `features/organizations/components/organization-form.tsx`
  - `features/auth/components/register-form.tsx`
  - `app/dashboard/organizations/new/page.tsx`
  - `app/dashboard/organizations/page.tsx`
  - `app/dashboard/organizations/[id]/page.tsx`
  - `app/dashboard/spaces/new/page.tsx`
  - `app/dashboard/profile/page.tsx`
  - `lib/constants.ts`
- **Pages and shared components:**
  - `app/(site)/page.tsx`
  - `app/(site)/how-it-works/page.tsx`
  - `app/(site)/organizations/[id]/page.tsx`
  - `app/dashboard/page.tsx`
  - `app/dashboard/requests/page.tsx`
  - `app/dashboard/bookings/page.tsx`
  - `app/dashboard/favorites/page.tsx`
  - `app/dashboard/spaces/page.tsx`
  - `app/dashboard/spaces/[id]/layout.tsx`
  - `app/dashboard/spaces/[id]/page.tsx`
  - `app/dashboard/loading.tsx`
  - `app/dashboard/error.tsx`
  - `app/error.tsx`
  - `app/not-found.tsx`
  - `app/(auth)/forgot-password/page.tsx`
  - `app/(auth)/update-password/page.tsx`
  - `components/common/*` (page header, empty state, stat card, status badges, access denied)
- **Design system:**
  - `styles/globals.css`
  - `components/ui/{button,input,textarea,select,card,dialog,alert-dialog,sheet}.tsx`
- **Types:** `types/database.types.ts`, regenerated. It is identical whether generated from the migrations or from the hosted database.
- **Tests:**
  - `tests/unit/validation.test.ts`
  - `tests/integration/db/search.test.ts`
  - `tests/e2e/{auth,booking-flow,owner-listing}.spec.ts`
  - `tests/e2e/{fixtures,global-setup,global-teardown}.ts`

## 6. Design improvements

- **Tokens, not hard-coded colours.**
  - [`styles/globals.css`](../frontend/src/styles/globals.css) defines the six brand colours once (`--brand-*`) and maps them to semantic tokens:
    - `primary` = Deep Green;
    - `secondary`/`accent` = Soft Sage;
    - `background` = Warm Ivory;
    - `women`/`women-soft` = Muted Berry and Soft Blush;
    - `women-led` = Warm Terracotta.
  - Components use only the semantic tokens. The old marigold accent was removed everywhere.
  - Text tones were checked for WCAG AA contrast:
    - berry text on blush 6.15:1;
    - green on ivory 5.87:1;
    - white on green 6.45:1;
    - muted text on ivory 5.36:1;
    - input borders 3.39:1.
- **Typography.**
  - DM Serif Display (headings and section titles) and DM Sans (everything else) are self-hosted with `next/font`; Geist and Fraunces were removed.
  - Serif applies to `h1`, `h2` and the `text-display` and `text-section` utilities only. Card titles, labels, buttons and `h3` stay sans, and synthetic bold is turned off for the serif.
- **Homepage.**
  - **Asymmetric hero:** copy, the search form, and the Explore Spaces and List a Space buttons on the left; two overlapping real photographs on the right. Only real, non-zero numbers are shown.
  - **Editorial grid:** the 8 space types in an uneven grid of photo tiles, each opening Explore Spaces with that type's filter.
  - **"Spaces That Empower Women":**
    - the required description, word for word;
    - a blush band rather than a pink section, with green buttons;
    - four photo highlights (women-led businesses, skill development, community groups, NGO initiatives), each a real filter link;
    - live women-friendly listings;
    - a plain note explaining self-reported labels versus a team review.
  - **Below:** a numbered How It Works timeline, recent listings, and a sage call-to-action band that stays visually separate from the dark footer.
- **Photographs.**
  - 15 photographs, all published under Creative Commons Attribution 2.0 (Flickr), resized and recompressed.
  - They are credited on `/credits`, which the footer and sign-in panel link to. They are described as illustrative: the people and places are not users or listings.
  - Statically imported, so Next.js serves responsive sizes with blur placeholders. Only the hero photo is preloaded.
- **Shape and depth.**
  - Radius is reduced to 8px (`--radius: 0.5rem`) across cards, panels and tiles.
  - Floating badges, decorative blobs and the hero illustration are gone.
  - Space cards use a border rather than shadow and lift.
- **Women-focused palette, not a pink page.**
  - Berry and blush appear only where something is women-focused: the filter group, chips, the women section header band, the listing form's women section, and the space page's women panel.
  - Terracotta marks a women-led provider.
  - Labels say "Self-reported" or "Verified". A verified mark is described as a team review, never as a safety certification.
- **Forms.**
  - Two-column sections with serif section titles; chip-style multi-select options; native radios and switches with visible focus.
  - Inputs are 40 px tall with stronger borders, and the sticky action bar is kept.
- **Dashboards and states.**
  - Sidebar with group labels and a clear active state; on phones, a scrolling chip bar that includes Sign out.
  - Restyled page headers, stat cards and empty states (dashed panel with a clear next action).
  - Loading skeletons match the new shapes.
- **Mobile and accessibility.**
  - The menu closes after navigation and contains the account section and Sign out.
  - The homepage search fields have visible labels; the Explore Spaces search fields have screen-reader labels. Chips have "(remove filter)" screen-reader text. `aria-current` is set on navigation. Focus outlines are full strength.
  - Images have meaningful alt text, or empty alt where decorative. Animations respect `prefers-reduced-motion`.

## 7. Database changes

One migration: [`20261223000100_activity_taxonomy.sql`](../backend/supabase/migrations/20261223000100_activity_taxonomy.sql).

- **What it does:**
  - `alter type public.space_purpose add value if not exists` for `womens_networking`, `ngo_workshop`, `community_outreach`, `social_awareness` and `incubation_mentoring`;
  - `alter type public.space_category add value if not exists 'training_centre'`.
- **Safety:** it only adds values. Nothing is renamed or dropped, no data is changed, and no function or RLS policy changes. `search_spaces()` takes enum arrays, so the new values are searchable without changes.
- **Applied:**
  - to the hosted project (`ctlsjygyxlhwvszsppht`) on 23 Dec 2026, after a dry run (`npm run db:push`, then `npm run db:push -- --apply`);
  - `npm run db:inspect` reports 10 applied migrations and every check passing;
  - TypeScript types generated from the hosted database are identical to those generated from the migrations (no drift).
- **Not changed:**
  - Authorisation is still enforced only in the database and Server Actions.
  - Role activation uses the existing `add_my_role` RPC, which refuses `admin`.
  - Organisation inserts still require the representative role under RLS.
  - Personal listings still require the owner role.

## 8. Tests performed

| Layer | Command | What was added or changed |
| --- | --- | --- |
| Static checks | `npm run lint`, `npm run typecheck`, `npm run build` | Whole monorepo (frontend, tests, scripts) |
| Unit | `npm run test:unit` | See below |
| Database (PostgreSQL 17, every migration) | `npm run test:db` | New taxonomy tests: the new activities and `training_centre` can be stored and searched (by filter and by text), old values still work, unknown values are refused |
| Hosted database | `npm run db:push`, `npm run db:inspect`, `npm run db:types:remote` | Migration applied; health checks; no schema drift |
| Live API | `npm run test:live` | Existing suite, re-run after the migration |
| Browser (Playwright, production build, hosted Supabase) | `npm run test:e2e` | See below |

**New unit tests**

- `navigation.test.ts`:
  - List a Space and Register an Organisation routing, signed in and signed out;
  - footer destinations are distinct;
  - the signed-in auth-page rules;
  - open-redirect protection;
  - page names.
- `taxonomy.test.ts`:
  - every database activity and category is in exactly one group or collection;
  - one "Other activities";
  - no duplicate labels;
  - the requested groups.
- `discovery.test.ts`:
  - presets put every filter in the URL, and the query receives exactly those;
  - page titles;
  - legacy-link translation;
  - chips (one per filter, remove only that filter, group chip, women tone);
  - Clear all;
  - paging reset.
- `validation.test.ts`: replaced the removed `applyCollection` test with legacy-link and "no hidden filters" tests.

**Browser tests**

- New `student-feedback.spec.ts`:
  - footer links signed out and signed in;
  - Sign out from the footer, dashboard sidebar and mobile menu, with the header updating and the dashboard locked afterwards;
  - the List a Space onboarding adds the owner role and opens the form;
  - the space form has no `role="checkbox"` or `role="radio"` buttons and no hidden inputs, with unique facility options and one "Other activities";
  - a signed-in account registers an organisation, and the dashboard shows all three roles and "Representing …";
  - Explore chips: remove one, the panel and URL stay in sync, tick to add, Clear all;
  - grouped activities in the filters;
  - legacy-link redirect;
  - the homepage hero, women section and search.
- Updated `auth.spec.ts`: the renamed organisation heading, and the header updates after sign-out from the avatar menu.
- Updated `owner-listing.spec.ts`: picks activities from three groups with native checkboxes, then checks the public page shows them under their groups.
- Updated `booking-flow.spec.ts`: shared search placeholder; native time selects.

Visual checks were made with screenshots of the homepage at 1366, 820 and 390 px, plus How It Works, credits, sign-in, the Explore women view, dashboards, the mobile menu and the listing form. A DOM check of the listing form found exactly one native checkbox per option, no `role="checkbox"` buttons and no hidden bubble inputs:

| Option set | Native checkboxes |
| --- | --- |
| Activities | 23 |
| Facilities | 17 |
| Privacy | 6 |
| Security | 7 |

## 9. Results

| # | Issue | Status | Verified by |
| --- | --- | --- | --- |
| 1 | Login and registration navigation; organisation creation while signed in | COMPLETED | Unit (routing rules); e2e (redirect to the organisation form, organisation created, roles shown) |
| 2 | Footer links | COMPLETED | Unit (distinct targets); e2e (signed out and signed in) |
| 3 | Sign-out (menu, mobile, dashboard, footer) | COMPLETED | e2e: four entry points, header updates, protected pages locked |
| 4 | Women-Friendly filters, chips, URL sync, Clear all | COMPLETED | Unit (chips, no hidden filters); e2e (remove, add, clear, legacy redirect) |
| 5 | Duplicate facility and privacy/security controls | COMPLETED | e2e DOM assertions; manual DOM count |
| 6 | Duplicate "Other activities" | COMPLETED | Unit; e2e (filters and form) |
| 7 | Grouped activity taxonomy, stored consistently | COMPLETED | Unit; database tests; migration applied; e2e (stored and shown grouped) |
| 8 | List a Space routing and onboarding | COMPLETED | Unit; e2e (one-click owner role, then form) |
| 9 | Real roles and represented organisations on the dashboard | COMPLETED | e2e (one, two and three roles; "Representing …") |
| 10 | Naming consistency | COMPLETED | Unit (page names); e2e selectors use the new names; source search for leftover spellings |
| D1 | Homepage redesign (hero, categories, women section) | COMPLETED | e2e (hero CTAs, required description, highlights, search); screenshots at three widths |
| D2 | Palette tokens, fonts, shapes, photos | IMPLEMENTED | Screenshots; no automated visual regression tests |
| D3 | Forms, dashboards, empty and loading states, mobile | IMPLEMENTED | Screenshots and e2e flows; not yet checked on physical phones |

Final test run (23 Dec 2026, on the final code):

| Check | Result |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run build` | Pass |
| `npm test` (unit and database) | **159/159 passed**: 76 unit, 83 database |
| `npm run db:verify` | All 10 migrations apply cleanly to a fresh PostgreSQL 17 |
| `npm run db:inspect` (hosted) | 10 migrations applied; all checks passed |
| `npm run test:live` (hosted) | **32/32 passed** |
| `npm run test:e2e` (production build, hosted) | **19/19 passed**: 9 existing, updated, and 10 new |
| Test data left on the hosted project | 0 test accounts, spaces, bookings, organisations, availability rows, favourites or files |

The first full browser run found one failure, in a test rather than the app. The listing form's sections are now labelled regions, and Playwright's substring match for the label "City" also matched the section "Capa**city** & use". The test now matches the label exactly.

## 10. Limitations and follow-ups

- **Role added before the organisation.** `createOrganization` adds the representative role before inserting the organisation, in two steps. If the insert then fails, for example because of a lost connection, the account keeps the role without an organisation. This is harmless: List a Space then asks where the space should be listed. A single RPC would make it atomic.
- **Sign-out is per browser.** It ends the session in the current browser only (`scope: "local"`). Changing the password in Profile & Roles signs out every device.
- **Verification.** Added on 26 December 2026: see [VERIFICATION_WORKFLOW.md](VERIFICATION_WORKFLOW.md). The wording never presents a label as a safety certification.
- **Photos.** The photos are CC BY 2.0 and must stay credited on `/credits` if they are reused or replaced. They show real people in illustrative roles; swap in the community's own consented photos when available.
- **Remaining Radix selects.** These are outside forms (Explore sort, availability time pickers, member roles), so they create no duplicate inputs.
- **Visual and device testing.** Screenshots were reviewed at desktop, tablet and phone widths in Chromium. There are no automated visual regression tests, and physical iOS and Android devices were not tested.
- **Development server.** The development server (Turbopack) once crashed with an internal "task is missing" error. Restarting `npm run dev` fixes it; it does not affect `npm run build` or production.

# Second round of feedback (26 December 2026)

| Feedback | What changed | Status | Verified by |
| --- | --- | --- | --- |
| Pages look alike | The homepage, Explore, space, organisation and How It Works pages each have their own composition; dashboards share one plain layout | IMPLEMENTED | Screenshots at desktop, tablet and phone widths |
| Hero and imagery | Full-width photographs and less empty space; every photograph is illustrative and credited, never presented as a listed space | IMPLEMENTED | Screenshots; homepage end-to-end test |
| Featured spaces | Real approved listings, newest first. With none, the section says so. | COMPLETED | End-to-end tests |
| Who uses shared spaces | Short descriptions of kinds of use, with no invented people or quotes | IMPLEMENTED | Screenshots |
| Active navigation | One rule marks the current section on nested pages too, on desktop and mobile | COMPLETED | Unit tests; `navigation.spec.ts` |
| Space page | Photos, facts, women-focused details with their source, calendar, clear request and question actions | COMPLETED | `booking-flow.spec.ts`, `verification.spec.ts` |
| Availability calendar | Four labelled day states with the day's times, for visitors and providers | COMPLETED | Unit, database and end-to-end tests |
| Community Impact | Four totals counted from recorded facts ([definitions](BOOKING_WORKFLOW.md#7-community-impact-figures)); a figure without data says so | COMPLETED | Database tests; `attendance.spec.ts` |
| Footer and icons | More compact footer; icons only where they add meaning | IMPLEMENTED | Screenshots; footer end-to-end tests |

Not checked on physical phones.

# Third round of feedback (29 December 2026)

| Feedback | What changed | Status | Verified by |
| --- | --- | --- | --- |
| The old account comes back after signing out and resetting the password | Three causes found and fixed: [AUTHENTICATION_SESSION_FIX.md](AUTHENTICATION_SESSION_FIX.md) | COMPLETED | `session.spec.ts`; unit tests |
| Logo | A community hall with two wings and an arched entrance, on the same dark green rounded square. One component draws it in the header, footer and menus; the browser and phone icons are made from it. | COMPLETED | `layout.spec.ts`; screenshots |
| Navigation | Smaller logo and links, even spacing, a 1-pixel line under the current page, profile picture aligned with the bell. The account menu opens under its button without moving the page, and works from the keyboard. | COMPLETED | `layout.spec.ts`, `navigation.spec.ts` |
| Spacing | One page width and margin, one distance between sections, less empty space | IMPLEMENTED | Screenshots; no page is wider than a 320-pixel phone screen (`layout.spec.ts`) |
| Typography | DM Serif Display and DM Sans kept. Four heading sizes with clear roles, smaller large headings, body line height 1.6. | IMPLEMENTED | Screenshots |
| Too many coloured cards | Sections, statistics, lists, tabs and empty states are open, separated by space and thin lines. Boxes remain for space cards and for booking and decision panels. | IMPLEMENTED | Screenshots |

IMPLEMENTED here means reviewed by eye in screenshots, at desktop and phone widths. Not checked on physical phones.
