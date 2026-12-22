# API documentation

The app has no hand-written REST API. It has three interfaces:

1. **Server Actions** (`frontend/src/features/*/actions.ts`). The app's write API, called from forms and buttons.
2. **Database functions (RPC)** exposed by Supabase. Server Actions call them for operations that must be atomic or need elevated checks.
3. **Table access through PostgREST**, limited by RLS and column grants. It is used for ordinary reads and writes.

All three run with the **signed-in user's session** (or anonymously), never with the service-role key.

## Conventions

Every Server Action:

- **validates its input** with the feature's Zod schema. These are the same schemas the forms use.
- **finds the user** with `getSessionUser()`. Identity comes from the verified JWT.
- **returns an `ActionResult`:**

  ```ts
  type ActionResult<T = null> =
    | { ok: true; data: T; message?: string }                                       // message: toast text
    | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };
  ```

- **revalidates** the affected routes on success. Some actions redirect instead of returning (noted below).
- **maps database errors** to plain language in `lib/action-result.ts`. For example, `bookings_no_overlapping_accepted` becomes "This time slot has already been booked.", and `42501` becomes a permission message.

## Server Actions

### Auth: `features/auth/actions.ts`

| Action | Input | Result |
| --- | --- | --- |
| `signIn(input, next?)` | `{ email, password }` | Redirects to `safeNextPath(next)`. Otherwise an error such as "Incorrect email or password." |
| `signUp(input, next?)` | `{ fullName, email, phone?, password, confirmPassword, signupRole, acceptTerms }`. `signupRole` must be `seeker`, `owner` or `organization_representative`. | `{ needsConfirmation }`. The confirmation link goes to `/auth/confirm?next=…`. |
| `signOut()` | none | Redirects to `/` |
| `requestPasswordReset(input)` | `{ email }` | Always "If an account exists for that email, a reset link is on its way." |
| `updatePassword(input)` | `{ password, confirmPassword }` | Needs a recovery session |

### Profile: `features/profile/actions.ts`

| Action | Input | Notes |
| --- | --- | --- |
| `updateProfile(input)` | `{ fullName, phone?, generalLocation? }` | Only these columns are updatable (column grants) |
| `addMyRole(role)` | `owner` or `organization_representative` | Calls RPC `add_my_role`. `admin` is refused. |
| `setProfilePhoto(storagePath \| null)` | Path in `profile-photos` under the user's own folder | The file is uploaded from the browser first. Storage policies restrict the folder. |

### Organisations: `features/organizations/actions.ts`

| Action | Input | Notes |
| --- | --- | --- |
| `createOrganization(input)` | `{ organizationName, organizationType, description, email, phone, location, website }` | Requires `organization_representative`. The creator becomes `owner` (trigger). |
| `updateOrganization(id, input)` | Same | Organisation owners and admins |
| `deleteOrganization(id)` | none | Organisation owners. Refused while the organisation still has any spaces. |
| `addOrganizationMember(input)` | `{ organizationId, email, role }` | RPC `add_organization_member`. The person must already have an account. |
| `updateOrganizationMemberRole(orgId, memberId, role)` | | RPC `update_organization_member_role`. The last owner is protected. |
| `removeOrganizationMember(orgId, memberId)` | | RPC `remove_organization_member` |

### Spaces: `features/spaces/actions.ts`

| Action | Input | Notes |
| --- | --- | --- |
| `createSpace(input)` | `{ details: {...}, women: {...}, publish: boolean }` (`publish: false` saves a draft) | Inserts the space and fills its `space_women_features` row. The client redirects to `/dashboard/spaces/{id}?created=1`. |
| `updateSpace(id, input)` | Same shape | Managers only (RLS) |
| `setListingStatus(id, status)` | `draft`, `published` or `unpublished` | |
| `deleteSpace(id)` | none | RPC `delete_space`. Hard-deletes a space without history, or archives it otherwise. Returns which happened. |
| `addSpacePhoto(spaceId, storagePath)` | Path `{spaceId}/{uuid}.{ext}` in `space-photos` | The file is uploaded from the browser with the user's session first. Storage policies check that the user manages the space. At most 10 photos. |
| `deleteSpacePhoto(photoId)` | | Removes the row and the file |
| `reorderSpacePhotos(spaceId, orderedIds)` | | The first photo becomes the cover |

### Availability: `features/availability/actions.ts`

| Action | Input | Notes |
| --- | --- | --- |
| `addAvailabilitySlots(input)` | `{ spaceId, startDate, endDate, weekdays[], ranges[{start,end}] }` | Creates a slot per matching date and range (up to 6 ranges). Slots overlapping existing ones are skipped and counted. Returns "Added N slots." |
| `setSlotAvailable(slotId, bool)` | | Closing or shortening a slot that holds an accepted booking is refused |
| `deleteAvailabilitySlot(slotId)` | | Same protection |
| `addBlockedPeriod(input)` | `{ spaceId, date, wholeDay, startTime?, endTime?, reason? }` | Can't overlap an accepted booking |
| `deleteBlockedPeriod(blockId)` | | |

### Bookings: `features/bookings/actions.ts`

| Action | Input | Notes |
| --- | --- | --- |
| `requestBooking(input)` | `{ spaceId, bookingDate, startTime, endTime, purpose, activityDescription, expectedAttendees, resourcesRequired[], organizationId?, additionalNote? }` | Inserts into `bookings`. The `validate_booking_insert` trigger enforces every rule (see [BOOKING_WORKFLOW.md](BOOKING_WORKFLOW.md)). Status is always `pending`. Returns `{ id }`. |
| `decideBooking(input)` | `{ bookingId, decision: "accepted" \| "rejected", response? }` | RPC `decide_booking` |
| `cancelBooking(input)` | `{ bookingId, reason? }` | RPC `cancel_booking`. A reason is required when a manager cancels. |

### Favourites: `features/favorites/actions.ts`

| Action | Input | Notes |
| --- | --- | --- |
| `toggleFavorite(spaceId)` | | Returns `{ favorited }` with "Saved to favourites." or "Removed from favourites." |

## Database functions (RPC)

Every function below is `SECURITY DEFINER` with `search_path = ''`, and checks the caller with `auth.uid()`. They are called with `supabase.rpc(name, args)`.

| Function | Callable by | Purpose |
| --- | --- | --- |
| `search_spaces(p_query, p_location, p_categories, p_purposes, p_facilities, p_price_tiers, p_min_capacity, p_available_on, p_women_friendly, p_women_only, p_women_led, p_washroom, p_childcare, p_menstrual_hygiene, p_privacy, p_security, p_organization_id, p_sort, p_limit, p_offset)` | anon, authenticated | Searches **published** spaces only. `p_sort` is one of `relevance`, `newest`, `capacity_asc`, `capacity_desc`, `price_asc`, `name`. `p_limit` is capped at 50. Each row includes `total_count` and the cover photo. |
| `get_space_schedule(p_space_id, p_from, p_to)` | anon, authenticated | Returns up to 120 days of `available`, `blocked` and `booked` segments for a published space. It contains no personal data. |
| `get_space_host(p_space_id)` | anon, authenticated | The host's display name, photo and member-since date. Never their email or phone. |
| `is_low_cost(p_pricing_type, p_price_amount, p_pricing_unit)` | anon, authenticated | Applies the admin-configured affordability thresholds |
| `get_space_location(p_space_id)` | authenticated | Address, postal code and coordinates. Returned only to managers, admins and requesters with an accepted booking; otherwise no rows. |
| `decide_booking(p_booking_id, p_decision, p_response)` | authenticated (managers) | Accepts or rejects. Locks the booking row, then the space row, and re-checks every rule. Concurrent overlapping accepts: exactly one wins. |
| `cancel_booking(p_booking_id, p_reason)` | authenticated | Applies the requester and manager cancellation rules |
| `delete_space(p_space_id)` | authenticated (managers) | Returns `deleted` or `archived` |
| `add_my_role(p_role)` | authenticated | `owner` or `organization_representative` only |
| `add_organization_member(p_organization_id, p_email, p_role)` | authenticated (organisation owners and admins) | |
| `update_organization_member_role(p_member_id, p_role)` | authenticated (organisation owners and admins) | Admins can't change owners or other admins |
| `remove_organization_member(p_member_id)` | authenticated | Members can leave; owners and admins can remove. The last owner can't. |

Helpers in the `private` schema (`is_admin`, `can_manage_space`, and so on) are not exposed through the API.

## Table access (PostgREST)

Reads use explicit column lists (for example `SPACE_COLUMNS` in `features/spaces/queries.ts`). `select *` would fail on `spaces`, because the location columns are not granted. A summary of what each role can reach:

| Table | anon | authenticated (beyond RLS row filters) |
| --- | --- | --- |
| `spaces` | Select published rows, without the location columns | Insert and update own or managed spaces. Selected columns only, never `owner_id` changes. |
| `space_photos`, `space_women_features` | Select (published spaces) | Managers write. `verification_status` is admin-only. |
| `space_availability` | Select (published spaces) | Managers write |
| `space_unavailable_periods` | none | Managers |
| `bookings` | none | Insert own request; select where related. **No update privilege.** Status changes only via the RPCs. |
| `profiles` | none | Select where related; update own `full_name`, `phone`, `general_location`, `profile_photo` |
| `user_roles` | none | Select own; **no writes** |
| `organizations`, `organization_members` | Select organisations with a published space | Per organisation role |
| `favorites` | none | Own rows only |
| `platform_settings` | Select | Admins update |

Complete policies: [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md).

## Route handlers

| Route | Purpose |
| --- | --- |
| `GET /auth/confirm` | Verifies email links (`token_hash` and `type`, or `code`) and redirects. `type=recovery` goes to `/update-password`. Failures go to `/login?error=link`. |
