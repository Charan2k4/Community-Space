# API documentation

The app has four interfaces:

1. **Server Actions** (`frontend/src/features/*/actions.ts`). The app's write API, called from forms and buttons.
2. **Database functions (RPC)** exposed by Supabase. Server Actions call them for operations that must be atomic or need elevated checks.
3. **Table access through PostgREST**, limited by RLS and column grants. It is used for ordinary reads and writes.

4. **A small read-only HTTP API** under `/api/v1`, for other clients (see [below](#http-api-apiv1)).

All of them run with the **signed-in user's session** (or anonymously), never with the service-role key.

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
| `updatePassword(input)` | `{ password, confirmPassword }` | Needs a session, ordinary or from a reset link. Ends every session of the account and redirects to `/login?reset=1`. |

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
| `requestOrganizationVerification(formData)` | `organizationId`, note | RPC `request_organization_verification`. Needs a description and a contact detail. |
| `deleteOrganization(id)` | none | Organisation owners. Refused while the organisation still has any spaces. |
| `addOrganizationMember(input)` | `{ organizationId, email, role }` | RPC `add_organization_member`. The person must already have an account. |
| `updateOrganizationMemberRole(orgId, memberId, role)` | | RPC `update_organization_member_role`. The last owner is protected. |
| `removeOrganizationMember(orgId, memberId)` | | RPC `remove_organization_member` |

### Spaces: `features/spaces/actions.ts`

| Action | Input | Notes |
| --- | --- | --- |
| `createSpace(input)` | `{ details: {...}, women: {...}, publish: boolean }` (`publish: false` saves a draft) | Inserts the space and fills its `space_women_features` row. The client redirects to `/dashboard/spaces/{id}?created=1`. |
| `updateSpace(id, input)` | Same shape | Managers only (RLS) |
| `setListingStatus(id, status)` | `draft`, `pending_approval`, `published` or `unpublished` | A listing that was never approved can only be submitted (`pending_approval`). `published` works only for approved listings; a trigger enforces it. |
| `deleteSpace(id)` | none | RPC `delete_space`. Hard-deletes a space without history, or archives it otherwise. Returns which happened. |
| `addSpacePhoto(spaceId, storagePath)` | Path `{spaceId}/{uuid}.{ext}` in `space-photos` | The file is uploaded from the browser with the user's session first. Storage policies check that the user manages the space. At most 10 photos. |
| `deleteSpacePhoto(photoId)` | | Removes the row and the file |
| `reorderSpacePhotos(spaceId, orderedIds)` | | The first photo becomes the cover |

### Availability: `features/availability/actions.ts`

| Action | Input | Notes |
| --- | --- | --- |
| `addAvailabilitySlots(input)` | `{ spaceId, startDate, endDate, weekdays[], ranges[{start,end}] }` | Creates a slot per matching date and range (up to 6 ranges). Slots overlapping existing ones are skipped and counted. Returns "Added N slots." |
| `setSlotAvailable(slotId, bool)` | | Closing or shortening a slot that holds an accepted booking is refused |
| `updateSlotTimes(input)` | `{ slotId, start, end }` | Same protection |
| `deleteAvailabilitySlot(slotId)` | | Same protection |
| `addBlockedPeriod(input)` | `{ spaceId, date, wholeDay, startTime?, endTime?, reason? }` | Can't overlap an accepted booking |
| `deleteBlockedPeriod(blockId)` | | |

### Bookings: `features/bookings/actions.ts`

| Action | Input | Notes |
| --- | --- | --- |
| `requestBooking(input)` | `{ spaceId, bookingDate, startTime, endTime, purpose, activityDescription, expectedAttendees, resourcesRequired[], organizationId?, additionalNote? }` | Inserts into `bookings`. The `validate_booking_insert` trigger enforces every rule (see [BOOKING_WORKFLOW.md](BOOKING_WORKFLOW.md)). Status is always `pending`. Returns `{ id }`. |
| `decideBooking(input)` | `{ bookingId, decision: "accepted" \| "rejected", response? }` | RPC `decide_booking` |
| `cancelBooking(input)` | `{ bookingId, reason? }` | RPC `cancel_booking`. A reason is required when a manager cancels. |
| `recordOutcome(formData)` | `bookingId`, `tookPlace`, `actualAttendees`, `communityProgramme` | RPC `record_booking_outcome`, after an accepted booking has finished |

### Favourites: `features/favorites/actions.ts`

| Action | Input | Notes |
| --- | --- | --- |
| `toggleFavorite(spaceId)` | | Returns `{ favorited }` with "Saved to favourites." or "Removed from favourites." |

### Women-focused verification: `features/verification/actions.ts`

| Action | Notes |
| --- | --- |
| `startVerification(formData)` | `spaceId`, `claim` (`women_friendly` or `women_only`). RPC `start_verification_request`. |
| `saveVerification(formData)` | Saves the answers; with the submit button it also sends the request. RPCs `save_verification_answers`, `submit_verification_request`. |
| `withdrawVerification(requestId)` | RPC `withdraw_verification_request` |
| `addEvidence(input)`, `removeEvidence(id)` | The browser uploads the file to the private bucket first. Storage policies check the path and the request's state. |

### Reports, enquiries and notifications

| Action | Notes |
| --- | --- |
| `submitReport(formData)` in `features/reports` | RPC `submit_report`. 10 a day. The reporter must be able to see the listing or booking. |
| `sendEnquiry(formData)`, `replyToEnquiry(formData)` in `features/enquiries` | RPCs `send_enquiry` (20 a day) and `reply_to_enquiry` |
| `openNotification`, `markNotificationRead`, `markAllNotificationsRead` in `features/notifications` | Change only `read_at` on the person's own rows |

### Administration: `features/admin/actions.ts`

Every action checks the role on the server, and every function below checks it again with `private.require_admin()`.

| Action | RPC |
| --- | --- |
| `reviewListing` | `review_listing` (approve, request changes, reject, remove) |
| `startVerificationReview`, `decideVerification`, `revokeVerification` | `start_verification_review`, `decide_verification_request`, `revoke_verification` |
| `updateReport` | `update_report` |
| `setAccountRestriction` | `set_account_restriction` |
| `reviewOrganization` | `review_organization` |
| `saveTaxonomy`, `saveAffordability` | Update `platform_settings` (RLS: admins) |
| `saveChecklistItem` | Writes `verification_checklist_items` (RLS: admins) |

## Database functions (RPC)

Every function below is `SECURITY DEFINER` with `search_path = ''`, and checks the caller with `auth.uid()`. They are called with `supabase.rpc(name, args)`.

| Function | Callable by | Purpose |
| --- | --- | --- |
| `search_spaces(p_query, p_location, p_categories, p_purposes, p_facilities, p_price_tiers, p_min_capacity, p_available_on, p_women_friendly, p_women_only, p_women_led, p_washroom, p_childcare, p_menstrual_hygiene, p_privacy, p_security, p_organization_id, p_sort, p_limit, p_offset)` | anon, authenticated | Searches **published** spaces only. `p_sort` is one of `relevance`, `newest`, `capacity_asc`, `capacity_desc`, `price_asc`, `name`. `p_limit` is capped at 50. Each row includes `total_count` and the cover photo. |
| `get_space_schedule(p_space_id, p_from, p_to)` | anon, authenticated | Returns up to 120 days of `available`, `blocked`, `booked` and `pending` segments for a published space. It contains no personal data. |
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
| `get_community_impact()` | anon, authenticated | Four totals; see [BOOKING_WORKFLOW.md](BOOKING_WORKFLOW.md#7-community-impact-figures) |
| `record_booking_outcome(p_booking_id, p_took_place, p_actual_attendees, p_community_programme)` | authenticated (requester or managers) | After the booking has finished |
| `start_verification_request`, `save_verification_answers`, `submit_verification_request`, `withdraw_verification_request` | authenticated (managers) | The provider's side of a verification |
| `submit_report`, `send_enquiry`, `reply_to_enquiry`, `get_enquiry_senders` | authenticated | Reports and questions |
| `request_organization_verification` | authenticated (organisation owners and admins) | |
| `review_listing`, `start_verification_review`, `decide_verification_request`, `revoke_verification`, `update_report`, `set_account_restriction`, `review_organization` | authenticated, **administrators only** | Decisions; each is written to the audit log |
| `get_admin_statistics`, `get_admin_monthly_activity`, `admin_search_users` | authenticated, **administrators only** | Reads for the administration pages |

Functions that only read are named `get_…`, `search_…` or `admin_search_…` and declared `stable`. Keep to this: the server repeats such calls when the connection drops (`lib/supabase/resilient-fetch.ts`), and never repeats any other.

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
| `notifications` | none | Own rows; update `read_at` only |
| `listing_reviews`, `organization_reviews` | none | Select where they manage the item. **No writes.** |
| `verification_*` | none | The space's managers; admins once submitted. Status only through RPCs. |
| `reports` | none | Own reports. **No writes** except through the RPC. |
| `space_enquiries` | none | Sender and the space's managers. Writes through RPCs. |
| `admin_audit_logs`, `report_notes` | none | Admins, read only |
| `platform_settings` | Select | Admins update |

Complete policies: [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md).

## Route handlers

| Route | Purpose |
| --- | --- |
| `GET /auth/confirm` | Verifies email links (`token_hash` and `type`, or `code`) and redirects. `type=recovery` goes to `/update-password`. Failures go to `/login?error=link`. |
| `GET /auth/ended?next=` | Removes the cookies of a session that has ended, then opens sign-in. A valid session is left alone and goes to `next`. |
| `GET /evidence/{id}` | Checks that the signed-in person may see a verification file, then redirects to a private link that works for 60 seconds |

## HTTP API: `/api/v1`

Read-only and public. It returns what the website shows to visitors, never an exact address or contact details.

| Route | Returns |
| --- | --- |
| `GET /api/v1/spaces` | Search results. Takes the same query parameters as `/explore`. |
| `GET /api/v1/spaces/{id}` | One public listing |
| `GET /api/v1/spaces/{id}/schedule?from=YYYY-MM-DD&to=YYYY-MM-DD` | Open, booked, pending and blocked times, up to 120 days |
| `GET /api/v1/impact` | Community Impact totals |

Answers are `{ "data": … }`, or `{ "error": { "code", "message" } }` with status 400, 404 or 503. A failure to reach the database is always 503, so a client can tell "no open times" from "try again". Signed-in clients would use Supabase directly with the person's own session: see [FUTURE_MOBILE_APP_READINESS.md](FUTURE_MOBILE_APP_READINESS.md).
