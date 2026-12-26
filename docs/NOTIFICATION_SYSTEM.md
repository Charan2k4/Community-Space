# Notifications

Notifications are rows in the `notifications` table. The database writes them in the **same transaction** as the event itself. If a booking is accepted, its notification exists; if the acceptance fails, there is no notification. The app has no permission to create one.

## What people are told about

| Person | Events |
| --- | --- |
| Person booking | Request sent, accepted, declined, cancelled by the provider, enquiry answered. Accepted and declined messages say when the provider added a message. |
| Provider and organisation managers | New request, booking cancelled, listing approved, changes needed or not approved, verification updates, message about a listing after a report, new enquiry |
| Organisation owners and admins | Decision on the organisation's verification |
| Administrators | Listing to review, approved listing changed, verification to review, new report, organisation to verify |
| Person who reported | Every update to their report |
| Restricted account | Restriction with its reason, and restoration |

Everyone who manages a space is told, so an organisation's booking request reaches all of its managers. The person who did something is not notified about their own action, except for "Booking request sent".

## Columns

| Column | Meaning |
| --- | --- |
| `user_id` | The recipient |
| `type`, `title`, `message` | What happened |
| `entity_type`, `entity_id`, `audience` | What it is about and in which capacity the person is told. No web address is stored: `features/notifications/links.ts` turns these into a page, and another client could map them to its own screens. |
| `read_at` | Empty while unread |
| `created_at` | When it happened |

## In the app

- The bell in the header shows the unread count.
- **Dashboard → Notifications** has the full history, an Unread filter, "mark as read" for one and "Mark all as read". Opening a notification marks it as read and goes to the item.
- The count updates while a page is open. Supabase Realtime tells the browser that a row was added, and the page fetches the new count from the database. If Realtime is not available, the count updates when another page is opened. Row Level Security also applies to Realtime, so people only hear about their own rows.
- Notifications are in-app only. No emails are sent for them.

## Privacy

Row Level Security lets people read only their own rows and change only `read_at`. Notifications to a provider about a report never say who reported.

## Where it lives

- Database: `private.notify()` and the triggers in `20261226000300_listing_moderation.sql`; other events call it from their own functions
- App: `frontend/src/features/notifications/`, `app/dashboard/notifications`
- Tests: `tests/integration/db/verification-reports.test.ts` ("notifications"), and each end-to-end scenario checks them on screen
