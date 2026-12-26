# Readiness for a future mobile app

No mobile app exists, and no choice has been made. This describes what a mobile client could reuse and what would still be needed.

## Why it can be added without a new backend

Rules are in the database, not in the web pages: who can see and change what, booking conflicts, approval, verification, limits and notifications. Any client that signs in with Supabase gets the same rules.

| Layer | Where | Mobile client |
| --- | --- | --- |
| Rules and permissions | `backend/supabase/migrations/` | Reused as they are |
| Database functions | `decide_booking`, `cancel_booking`, `submit_report` and others ([list](API_DOCUMENTATION.md)) | Called with `supabase.rpc()` |
| Validation | `features/*/schemas.ts` (Zod) | Reusable from TypeScript |
| Types | `types/database.types.ts` | Reusable from TypeScript |
| Calendar and time logic | `lib/schedule.ts` (no browser code) | Reusable from TypeScript |
| Server Actions | `features/*/actions.ts` | Web only. They are thin: check input, call the database, refresh pages. |
| Screens | `components/`, `app/` | Web only |

## Read-only API

| Route | Returns |
| --- | --- |
| `GET /api/v1/spaces` | Public listings. Same filters as Explore Spaces (`q`, `location`, `category`, `women`, `page` and so on). |
| `GET /api/v1/spaces/{id}` | One public listing, never its street address |
| `GET /api/v1/spaces/{id}/schedule?from=&to=` | Open, pending, booked and blocked times, up to 120 days |
| `GET /api/v1/impact` | Community Impact totals |

Success: `{ "data": …, … }`. Error: `{ "error": { "code", "message" } }`. Times are the space's local time, with its `timezone`. Fields will not be renamed or removed in v1; a breaking change would be `/api/v2`.

There are deliberately no write routes. A mobile app would use the Supabase client for bookings and other changes, so booking and permission rules are not written twice.

## Sign-in

- The web uses Supabase Auth with cookies. A mobile app would use the same accounts through `supabase-js`, with the session in the phone's secure storage and automatic refresh.
- Roles come from `user_roles` in the database, so they apply immediately on every client.
- Needed later: an app link (for example `communityspacebank://auth/confirm`) in Supabase's Redirect URLs, for confirmation and password-reset emails.
- Only the publishable key may be in an app. Never the service-role key.

## Notifications

Each stores what it is about (`entity_type`, `entity_id`, `audience`), not a web address, so an app can open its own screen. Push messages would need a table of device tokens and a small sender triggered by new rows.

## The website on phones

Main pages are checked for sideways scrolling at 360 px. Navigation, dashboards, booking form and calendar have small-screen layouts, and controls are native inputs. It has not been tested on physical phones.

## Options

| Option | Good for | Effort | Limits |
| --- | --- | --- | --- |
| Installable website (PWA) | Quick start, one codebase | Small | No app store presence by default; limited push on iPhone |
| Expo (React Native) | A real app for both platforms using TypeScript, the same types and validation | Large: all screens are new | App store accounts and reviews |
| Wrapper around the website (Capacitor) | Store presence with little new code | Medium | Feels like a website; stores may reject simple wrappers |

**Suggestion:** first see how people use the website on their phones. If they need push messages or an app store listing, Expo fits this project best.

## What an app would still need

1. The decision above, and app store accounts.
2. Shared code (`schemas`, `types`, `schedule.ts`) moved into a workspace package used by both.
3. All screens, secure session storage and app links.
4. Device tokens and push sending, if wanted.
5. Tests on real devices.
