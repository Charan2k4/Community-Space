# Authentication and authorisation

## Authentication (Supabase Auth)

| Flow | Where | Notes |
| --- | --- | --- |
| Register | `/register?as=seeker\|owner\|organization` → `signUp()` | Three tabs, one per public role. The chosen role is sent as `signup_role` in the user metadata. Email confirmation is **required** (project setting, verified by the live tests). |
| Confirm email | Link → `/auth/confirm` | Accepts both `token_hash` and `type` (the recommended template) and the default PKCE `code` link. After confirmation the user is signed in and sent to `next` (default `/dashboard`). |
| Sign in | `/login` → `signIn()` | Email and password. Supabase errors are mapped to plain messages, such as "Incorrect email or password." |
| Sign out | Account menu, phone menu, dashboard or footer → `signOut()` | Ends this browser's session, removes its cookies and sends the user to `/`. Other tabs follow. |
| Forgot password | `/forgot-password` → `requestPasswordReset()` | Always shows the same message, so it doesn't reveal whether an email is registered. The link goes to `/auth/confirm`, then `/update-password`. It never signs the person in to the rest of the site. |
| Update password | `/update-password` → `updatePassword()` | From a reset link, or signed in (Profile & roles → Change password). Ends the account's sessions on every device; the person signs in again. |

**Password rules:** 8–72 characters, with at least one letter and one number (Zod, enforced on the client and the server).

**Open-redirect protection:** `next` parameters pass through `safeNextPath()`. It accepts only same-site paths starting with a single `/`, and anything else falls back to `/dashboard`.

### Sessions

- `@supabase/ssr` keeps the session in cookies. They are **not** HTTP-only, because the browser client needs the session to upload files. See [SECURITY_REVIEW.md](SECURITY_REVIEW.md#remaining-risks-and-recommendations).
- **`proxy.ts`** runs on every page request. It:
  - refreshes the session
  - redirects signed-out visitors on `/dashboard/**` and `/admin/**` to `/login?next=…`
  - sends signed-in users away from `/login`, `/register` and `/forgot-password`
  - treats a session made by a reset link as signed out everywhere except `/update-password`, and ends it after an hour
- **Pages and layouts** call `requireUser()` or `getSessionUser()` (`src/lib/auth.ts`). Identity comes from `supabase.auth.getClaims()`, which verifies the JWT, and `getUser()`, which asks Supabase whether the session still exists. An ended session goes through `/auth/ended`, which removes its cookies. Roles are always read from the `user_roles` table.
- **Tabs.** `SessionSync` tells other tabs when someone signs in or out.
- **Background.** The bug behind these rules is described in [AUTHENTICATION_SESSION_FIX.md](AUTHENTICATION_SESSION_FIX.md).
- **Connection problems.** If Supabase cannot be reached, sign-in says so instead of blaming the password, and a page shows an error instead of treating the person as having no roles.

## Roles

| Role | Granted by | Can be self-assigned? |
| --- | --- | --- |
| `seeker` | The sign-up trigger, for every account | n/a |
| `owner` | Sign-up choice, or later from Profile & roles (`add_my_role`) | Yes |
| `organization_representative` | Sign-up choice, `add_my_role`, or automatically when added to an organisation as manager or above | Yes |
| `admin` | The platform team only: `npm run admin:grant -- <email>` (service role) or SQL | **No** |

How admin escalation is prevented, with tests confirming each layer against the hosted project:

1. The sign-up trigger (`private.handle_new_user`) accepts only `owner` or `organization_representative` from `signup_role`. Anything else, including `admin`, is ignored.
2. `authenticated` has **no** insert, update or delete privilege on `user_roles`.
3. `add_my_role('admin')` raises `42501`.
4. The admin area checks `user_roles` on the server and shows "Access denied" to non-admins. Every admin query is also filtered by RLS (`private.is_admin()`).
5. Every administrator function calls `private.require_admin()` before doing anything, so calling it directly does not help.

```bash
npm run admin:grant -- person@example.org            # grant (the person must have registered)
npm run admin:grant -- person@example.org --revoke   # revoke
```

## Authorisation (database-enforced)

Every table has RLS. Helper functions in the non-exposed `private` schema decide access:

- `is_admin`
- `has_role`
- `org_role`
- `is_org_member`
- `is_org_manager`
- `can_manage_space`
- `can_view_space`
- `can_view_profile`
- `is_space_requester`
- `is_restricted`
- `require_admin`

| Action | Who may do it |
| --- | --- |
| List a personal space | Users with the `owner` role, as themselves only |
| List an organisation space | Organisation members with role owner, admin or manager |
| Edit, publish or delete a space; manage photos, slots and blocks | The space's managers: the owner, or the organisation's managers. Admins too. |
| See drafts | The space's managers and organisation members, and admins |
| See a space's exact address | Managers, admins, and requesters whose booking was accepted (`get_space_location`) |
| Make a listing public | An administrator approves it (`review_listing`). Managers can then unpublish and republish. |
| Request a booking | Any signed-in user, for a published space they don't manage |
| Accept or reject | The space's managers (`decide_booking`) |
| Cancel | The requester (pending or accepted, before the start), or a manager (accepted only, with a reason) |
| See a booking | The requester, the space's managers, members of the organisation it was booked for, admins |
| See someone's email or phone | The person themselves, admins, and people in a booking or organisation relationship with them (see [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)) |
| Verify women-focused claims | Admins only, through `decide_verification_request`, and not for a space they manage |
| Open verification evidence | The space's managers, and admins once the request is submitted |
| Record attendance | The requester or a manager, after the booking has finished; only a manager can correct it |
| Read reports | The reporter and admins |
| Restrict an account | Admins (`set_account_restriction`). A restricted person can sign in and read, but a database trigger refuses every change. |

Organisation member roles (owner, admin, manager, member) and their powers are listed in [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md#roles-and-permissions).

## Keys and secrets

| Key | Where | Exposure |
| --- | --- | --- |
| Publishable key (`sb_publishable_…`) | `frontend/.env.local` as `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public by design. RLS limits what it can do. |
| Secret / service-role key (`sb_secret_…`) | `backend/.env.local` only | Never in the browser, never prefixed with `NEXT_PUBLIC_`, never in Vercel. Used by `admin:grant` and test setup only. |
| Database password (inside `SUPABASE_DB_URL`) | `backend/.env.local` only | Used by migration and inspection scripts. Masked in all script output. |
