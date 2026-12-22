# Database design

The whole database is defined by the SQL files in [`supabase/migrations/`](../supabase/migrations). They run in filename order:

| Migration | Contents |
| --- | --- |
| `…000100_foundation` | Extensions (`btree_gist`, `pg_trgm`), the `private` schema for helper functions, all enum types, shared trigger helpers |
| `…000200_profiles_and_roles` | `profiles`, `user_roles`, sign-up trigger, role helpers, `add_my_role()` |
| `…000300_organizations` | `organizations`, `organization_members`, membership rules and RPCs |
| `…000400_spaces` | `spaces`, `space_photos`, `space_women_features`, `platform_settings`, `is_low_cost()` |
| `…000500_availability_and_bookings` | `space_availability`, `space_unavailable_periods`, `bookings`, the booking engine (`decide_booking`, `cancel_booking`, `get_space_schedule`) |
| `…000600_favorites_rls_and_grants` | `favorites`, Row Level Security on every table, explicit privileges |
| `…000700_discovery_and_listing_functions` | `search_spaces()`, `get_space_host()`, `delete_space()` |
| `…000800_storage` | Storage buckets and storage policies |
| `…000900_space_location_privacy` | Hides a space's exact address and coordinates from the public API; adds `get_space_location()` |

Apply them with `npm run db:push` (see the README). Test them locally with `npm run db:verify` and `npm run test:db`.

## Tables and relationships

```
auth.users ──1:1── profiles ──1:N── user_roles
                      │
                      ├──1:N── organization_members ──N:1── organizations
                      │                                        │
                      ├──1:N── spaces (owner_id) ───N:1────────┘ (organization_id, optional)
                      │          ├──1:N── space_photos
                      │          ├──1:1── space_women_features
                      │          ├──1:N── space_availability
                      │          ├──1:N── space_unavailable_periods
                      │          └──1:N── bookings
                      ├──1:N── bookings (requester_id)
                      └──1:N── favorites ──N:1── spaces
platform_settings (key/value, e.g. low-cost thresholds)
```

| Table | Purpose | Notable rules |
| --- | --- | --- |
| `profiles` | One row per account (name, email, phone, area, photo) | Created by a trigger on `auth.users`. Email is kept in sync. Unique `lower(email)`. |
| `user_roles` | Roles: `seeker`, `owner`, `organization_representative`, `admin` | Unique `(user_id, role)`. Users can't write to it directly. |
| `organizations` | NGOs, housing societies, colleges, etc. | `verification_status` and `created_by` can't be set by non-admins (trigger). |
| `organization_members` | Membership with role `owner` / `admin` / `manager` / `member` | The creator becomes `owner`. The last owner can't leave or be demoted. |
| `spaces` | Listings | Pricing consistency check. Coordinates are both set or both null. Generated full-text `search_vector`. Valid IANA `timezone`. `owner_id` can't change. |
| `space_photos` | Photo metadata (file lives in Storage) | At most 10 per space. `storage_path` must start with `<space_id>/`. Only `display_order` is updatable. |
| `space_women_features` | Women-focused and safety attributes | Created automatically for each space. `women_only` implies `women_friendly`. `verification_status` is admin-only and resets to `self_reported` when claims change. |
| `space_availability` | Open time slots per date | Overlapping slots for the same space are rejected (exclusion constraint). |
| `space_unavailable_periods` | Blocked dates or times | Null times mean the whole day. Can't overlap an accepted booking. |
| `bookings` | Booking requests | See the booking engine section below. |
| `favorites` | Saved spaces | Unique `(user_id, space_id)`. |
| `platform_settings` | Configurable values | `affordability.low_cost_max` per pricing unit (₹300/hour, ₹1,000/half-day, ₹2,000/day, ₹800/session, ₹8,000/week, ₹20,000/month). Admin-editable. |

Foreign-key delete behaviour is chosen to protect history:

- A space with bookings can't be hard-deleted (`restrict`). `delete_space()` archives it instead.
- If a requester deletes their account, their bookings stay for the provider (`set null`).

## Roles and permissions

- **Everyone gets `seeker`.**
- **Sign-up can also grant `owner` or `organization_representative`.** The sign-up trigger reads `signup_role` from the auth metadata and only accepts these values. Anything else, including `admin`, is ignored.
- **Users can add roles later.** `add_my_role(role)` lets a signed-in user switch on `owner` or `organization_representative`. It refuses `admin` with error `42501`.
- **Admin is granted only by the platform team.** It is done with SQL or `npm run admin:grant` (service-role key, server-side only).
- **Organisation powers:**

  | Role | Edit profile | Manage members | Manage spaces and bookings | Delete organisation |
  | --- | --- | --- | --- | --- |
  | owner | yes | yes | yes | yes |
  | admin | yes | yes, but not owners or admins | yes | no |
  | manager | no | no | yes | no |
  | member | no | no | view only | no |

  Adding someone as `manager` or above automatically gives them the `organization_representative` role.

## Row Level Security

Every table has RLS enabled. Default privileges for `anon` and `authenticated` are revoked and replaced with explicit table-level and column-level grants. A forgotten policy therefore fails closed.

Helper functions live in the `private` schema, which isn't exposed through the API. They are `SECURITY DEFINER` with `search_path = ''`:

- `is_admin`
- `has_role`
- `org_role`
- `is_org_member`
- `is_org_manager`
- `can_manage_space`
- `can_view_space`
- `can_view_profile`
- `is_space_requester`

Summary of who can read what:

| Data | Who can read it |
| --- | --- |
| Published spaces, their photos and women features | Everyone (anonymous included). Location columns are excluded; see below. |
| Draft, unpublished and archived spaces | Their managers, organisation members, admins. Requesters with booking history can still see the space they booked. |
| A space's address, postal code and coordinates | Only via `get_space_location()`: managers, admins, and requesters whose booking was **accepted** |
| Availability slots | Anyone who can view the space. Slots contain only dates and times. The combined schedule (`get_space_schedule()`) adds blocked and booked segments without any personal details. |
| Blocked periods (including private notes) | Managers and admins |
| Bookings | The requester, the space's managers, members of the organisation it was booked for, admins |
| Profiles (email, phone) | The person, admins, the managers of a space they requested, organisation co-members, and the requester once the owner accepted (to contact the owner) |
| Organisations | Their members and admins. Everyone else once the organisation has a published space. |
| Favourites | Only the owner |

Writes are limited to the right people and the right columns. For example, a user can only update `full_name`, `phone`, `general_location` and `profile_photo` on their own profile. Bookings have **no** update privilege at all: status changes only happen through `decide_booking()` and `cancel_booking()`.

## Booking engine

### Storage and time zones

- A booking stores `booking_date`, `start_time` and `end_time` as **wall-clock values in the space's `timezone`** (default `Asia/Kolkata`).
- A generated column `slot tsrange` combines them for range maths. `24:00` is allowed as an end time, meaning midnight.
- "Today" and "now" are always computed in the space's time zone (`private.space_local_now()`), so a booking made from another country can't slip into the past.

### Rules checked when a request is inserted

These live in the `validate_booking_insert` trigger. Each failure gives a friendly message:

1. Start before end. At least 15 minutes long.
2. The date is in the future in the space's time zone, and at most 365 days ahead.
3. The space is published, and the requester doesn't manage it.
4. Attendees ≤ capacity. Requested resources are a subset of the space's resources.
5. The whole time range is covered by open availability slots.
6. It doesn't overlap a blocked period or an accepted booking.
7. The status is forced to `pending`. Booking on behalf of an organisation requires membership.

### Constraints that make the rules unbreakable

| Constraint | Guarantees |
| --- | --- |
| `bookings_no_overlapping_accepted` (exclusion, `WHERE status = 'accepted'`) | Two accepted bookings for the same space can never overlap. This holds even if application code has a bug. |
| `bookings_no_duplicate_pending` | The same person can't have two overlapping pending requests for one space |
| `space_availability_no_overlap` | Availability slots of a space don't overlap |
| `bookings_valid_range`, `bookings_min_duration` | Sane time ranges |

### Accepting or rejecting: `decide_booking(id, decision, response)`

- **Lock ordering.** It locks the booking row first, then the space row (`FOR UPDATE`). Two managers accepting overlapping requests at the same moment are therefore processed one after another. The second sees the first's acceptance and gets "This time slot has already been booked."
- **Accept.** It re-checks the request is still pending, still in the future, still inside availability, not blocked and not overlapping. If the exclusion constraint fires anyway, the error is turned into the same friendly message.
- **Hidden existence.** "Not found" and "not allowed" return the same error, so outsiders can't probe booking IDs.

### Cancelling: `cancel_booking(id, reason)`

- The requester can cancel a pending or accepted booking before it starts.
- A manager can cancel an accepted booking before it starts, and must give a reason.
- Cancelling an accepted booking releases the slot immediately, because the exclusion constraint only covers accepted rows.

### Protecting accepted bookings

- Availability slots that contain upcoming accepted bookings can't be deleted, shortened or switched off.
- New blocked periods can't overlap accepted bookings.

### The public schedule: `get_space_schedule(space, from, to)`

- Returns at most 120 days of `available`, `blocked` and `booked` segments for a published space.
- It never includes who booked, the purpose, or blocked-period notes.

## Discovery

`search_spaces(...)` is `SECURITY DEFINER` and only ever returns **published** spaces. It supports:

- full-text search with ranking (weights: name, then location, then description)
- location matching (case-insensitive, with LIKE wildcards escaped)
- category, purpose and facility filters
- minimum capacity
- availability on a date
- price tiers (`free`, `discounted`, `low_cost`, `paid`). Low cost means a paid price at or below `platform_settings.affordability`.
- every women-focused flag
- organisation
- sorting
- paging (`p_limit` is capped at 50; `total_count` is returned)

## Storage

| Bucket | Public read | Who can write | Limits |
| --- | --- | --- | --- |
| `space-photos` | Files of spaces the reader may view | Managers of the space whose ID is the first folder of the path | 5 MB; JPG, PNG, WebP |
| `profile-photos` | Yes | Only the user, inside the folder named with their user ID | 2 MB; JPG, PNG, WebP |

**No bucket exists for organisation documents yet.**

- Verification uploads belong to Checkpoint 6.
- When added, that bucket must be **private**, readable only by the organisation's admins and platform admins.

## Not yet applied to the hosted project

The migrations have been verified against PostgreSQL 17 locally, as part of the automated tests.

At the time of writing they have **not** been applied to the Supabase project `ctlsjygyxlhwvszsppht`, because applying them requires the database password. To apply them, fill in `SUPABASE_DB_URL` in `.env.local` and run `npm run db:push -- --apply`.
