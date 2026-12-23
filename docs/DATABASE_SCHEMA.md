# Database design

The whole database is defined by the SQL files in [`backend/supabase/migrations/`](../backend/supabase/migrations). They run in filename order. **All 10 are applied to the hosted project** `ctlsjygyxlhwvszsppht` (PostgreSQL 17); `npm run db:inspect` checks the live state.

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
| `20261223000100_activity_taxonomy` | Adds activity values (`womens_networking`, `ngo_workshop`, `community_outreach`, `social_awareness`, `incubation_mentoring`) and the `training_centre` space type for the grouped taxonomy in `frontend/src/lib/taxonomy.ts`. Additive only. |

Apply new migrations with `npm run db:push -- --apply` (see [SUPABASE_SETUP.md](SUPABASE_SETUP.md)). Test them locally first with `npm run db:verify` and `npm run test:db`.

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

### Storage

| Bucket | Bucket type | Who can upload, replace or delete | Limits |
| --- | --- | --- | --- |
| `space-photos` | Public | Managers of the space whose ID is the first folder of the path (`{space_id}/{uuid}.{ext}`) | 5 MB; JPG, PNG, WebP |
| `profile-photos` | Public | Only the user, inside the folder named with their user ID | 2 MB; JPG, PNG, WebP |

**What "public" means here.**

- **Why public.** Listing photos are meant to be seen by everyone, so they are served from Supabase's CDN by public URL. This works with `next/image`.
- **Listing through the API.** The storage `SELECT` policy limits it to files of spaces the reader may view.
- **Direct URLs.** A public URL is not protected by policies. A photo uploaded while a listing is still a draft can be opened by anyone who has its exact URL. File names are random UUIDs and are never published for drafts.

**No bucket exists for organisation documents yet.**

- Verification uploads belong to Checkpoint 6.
- When added, the `organization-documents` bucket must be **private** and served with short-lived signed URLs, readable only by the organisation's admins and platform admins.

## Live state

The hosted project was empty before the migrations were applied. Only the pre-existing event trigger `ensure_rls` (function `public.rls_auto_enable`) existed. It enables RLS on new tables in `public`, is compatible with these migrations, and was left untouched.

`npm run db:inspect` (22 Dec 2026) reports:

- **Tables and policies:** 12 tables, all with RLS enabled and 33 policies.
- **Constraints:** the 5 key constraints, including `bookings_no_overlapping_accepted`, are present.
- **Function privileges:** `anon` may execute only `search_spaces`, `get_space_schedule`, `get_space_host` and `is_low_cost`.
- **Column privileges:** the location columns are not readable by `anon` or `authenticated`.
- **Sign-up trigger:** `on_auth_user_created` is installed.
- **Storage:** both buckets exist with their limits, along with 8 storage policies.
- **Settings:** the affordability settings row is seeded.
