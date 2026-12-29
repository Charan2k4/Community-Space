# Sign-out and password reset: root cause and fix

29 December 2026

## The report

A student signed out, reset the password, then refreshed the page or typed the address again. The site showed the old account as signed in.

The report was correct. New browser tests were run on the old version first: 3 of 6 failed, one for each cause below. All 6 pass on the fixed version.

## Root causes

| # | Cause | What the person saw |
| --- | --- | --- |
| 1 | **A reset link starts a real session.** Supabase needs one to change the password. The site treated it as an ordinary sign-in, and kept it after the password was changed. | Opening the link, or finishing the reset, left the account signed in on every page. This is the reported bug. |
| 2 | **Old cookies were still accepted after signing out.** The site checked that the token was genuine and not expired, but not whether its session still existed. A token lasts up to one hour. | If old cookies came back, for example from a refresh that was still running during sign-out, the account came back too. |
| 3 | **Tabs did not know about each other.** | After signing out in one tab, the others still showed the account. |

## The fix

| Part | What it does | Code |
| --- | --- | --- |
| Reset sessions are marked | Opening a reset link stores the session's id in an HTTP-only cookie. That session only opens the "Choose a new password" page; everywhere else the visitor is signed out. An unfinished reset ends after one hour. If the mark cannot be stored, the session is ended at once. | `app/auth/confirm/route.ts`, `lib/supabase/session-cookies.ts`, `lib/supabase/proxy.ts` |
| A new password signs out every device | After the change, all of the account's sessions are ended, the cookies are removed, and the person signs in with the new password. | `updatePassword()` in `features/auth/actions.ts` |
| Pages check that the session still exists | Pages that show an account ask Supabase Auth, not only the token. | `lib/auth.ts` |
| Leftover cookies are removed | A page that finds an ended session sends the browser to `/auth/ended`, which removes the cookies and opens sign-in. It leaves a valid session alone, so a link to it cannot sign anyone out. | `app/auth/ended/route.ts` |
| Signing out always clears this browser | The cookies are removed even when Supabase cannot be reached. | `signOut()` in `features/auth/actions.ts` |
| Tabs stay in step | A tab announces a sign-out to the others. A tab also checks when it is opened again or restored by the Back button. | `components/layout/session-sync.tsx` |

Session persistence is unchanged: a refresh keeps an ordinary sign-in.

## The rules now

- **Sign out** ends the session in this browser, in all its tabs. Other devices stay signed in.
- **Changing the password**, from a reset link or from Profile & roles, ends the sessions on every device, including this one.
- **A reset link** can change the password and nothing else.

## Required scenarios

All in `tests/e2e/session.spec.ts`, against the production build and the hosted Supabase project.

| | Scenario | Result |
| --- | --- | --- |
| A | Sign in → refresh → still signed in | Pass |
| B | Sign out → refresh → still signed out | Pass |
| C | Sign out → type the dashboard address → sign-in page | Pass |
| D | Sign out → profile, notifications, administration, Back button → sign-in page | Pass |
| E | Reset link → leave without finishing → signed out. New password → signed out everywhere, a second device included; the old password is refused | Pass |
| F | Sign in with the new password → dashboard | Pass |
| G | Sign out → close the browser → open the site again → signed out | Pass (a new browser started with the saved cookies) |
| H | Sign out in one tab → the other tabs follow | Pass |

Also tested: cookies of an ended session, and used or invalid reset links.

## Limits

- **Supabase tokens cannot be recalled.** Ending a session stops it being renewed, and the website refuses it at once. Someone who had copied the token could still call the Supabase API directly until the token expires, at most one hour later. Supabase works this way; a shorter token life can be set in its dashboard.
- **The email itself was not tested.** Supabase refuses to send to the `example.com` test accounts, so the tests create the same kind of single-use link without an email. The other link format, used by Supabase's default email template, is covered by a unit test of the route. **Check one reset with a real inbox**, after setting the addresses and templates in [SUPABASE_SETUP.md](SUPABASE_SETUP.md#3-auth-configuration-dashboard-one-time).
- **One more request per page.** Pages for signed-in people ask Supabase Auth once. It runs at the same time as the profile and role reads.
