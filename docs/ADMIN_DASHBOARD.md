# Administration

Administrators work at `/admin`. Every number comes from the database when the page opens.

## Becoming an administrator

Nobody can sign up as one or give themselves the role. The project owner grants it from the command line, after the person has registered:

```bash
npm run admin:grant -- person@example.org
npm run admin:grant -- person@example.org --revoke
```

Access is checked three times: every admin page checks the role on the server, every admin database function checks it again, and Row Level Security filters the data. Hiding a link is never the protection.

## Pages

| Page | What it is for |
| --- | --- |
| Overview | What is waiting for a decision; twelve totals counted from the database (users, seekers, owners, organisations, listings, approved and pending listings, booking requests, accepted bookings, pending verification requests, open complaints, reported listings); recent administrator actions |
| Listings | Review submitted listings with photos, details and the private address; approve, request changes or reject. Approved listings that were edited later are listed too. |
| Verification | Women-focused verification requests ([workflow](VERIFICATION_WORKFLOW.md)) |
| Reports | Filter by category and status; read the report with the listing or booking; add internal notes; reply; message the provider; resolve or dismiss |
| Users | Search by name or email, filter by role or restriction; see organisations, listings, requests and reports; restrict or restore |
| Organisations | Search, see members and spaces, verify, decline or remove verification |
| Analytics | Totals, month-by-month charts (with a table of the same figures), listings by type, requests by status, reports by category |
| Settings | Space types and activities offered, low-cost limits, verification checklist |
| Audit log | Who did what, when, and the state before and after |

## Listing approval

```
draft ──submit──► pending approval ──► published ("Approved") ◄──► unpublished
                        ├──► changes requested ──submit again──► pending approval
                        └──► rejected ──────────submit again──► pending approval
```

- Only approved listings are public. Providers cannot publish a listing that has never been approved.
- After approval a provider can unpublish and publish again freely, unless they changed important details while it was hidden.
- Editing the name, description, address, photos or similar details of a public listing keeps it public and puts it in the review queue as "changed since review". Changing price or capacity does not.
- Rejecting or requesting changes needs a reason, which the provider sees.
- Removing a public listing hides it. Bookings and history are kept.

## Restricting an account

A restricted person can sign in and read, but cannot book, list or change anything; the database refuses it. Their own public listings are hidden. The person sees the reason. Restoring lifts the restriction; hidden listings are published again by the provider. Administrators cannot be restricted here.

## Organisation verification

An owner or admin of an organisation asks for it on the organisation's dashboard page. A description and a contact detail are required first. Changing the organisation's name later removes the verification.

## Space types, activities and labels

- Space types and activities can be switched on or off. Listings that already use one keep it. The names themselves are defined in code (`frontend/src/lib/constants.ts`, `lib/taxonomy.ts`), because the database uses fixed values.
- Women-friendly, women-only and women-led are declared by providers. Platform Verified is only ever given by a review.

## Limits on administrators

They cannot review a listing, organisation or verification they manage themselves, and cannot change or delete audit records.

## Audit log

Recorded automatically by the database: listing decisions, verification review, decision and removal, report updates and notes, organisation decisions, account restriction and restoration, and settings changes. Each entry has the administrator, action, item, previous and new state, time and context.

## How the figures are counted

- **Users, seekers, owners:** accounts, and accounts with that role. One person can be both seeker and owner.
- **Spaces listed:** all listings except archived ones. **Approved:** approved at some point, and now published or unpublished.
- **Active organisations:** not rejected, and with a public space or an accepted booking.
- **Booking requests:** all requests ever sent, whatever their status.
- **Women-friendly, women-only, Platform Verified:** public listings only.
- **By month:** Indian Standard Time. Accepted requests are counted in the month they were sent.

## Where it lives

- Database: migrations `20261226000200` (audit, restrictions), `…300` (listings), `…500` (reports), `…600` (statistics, organisations, accounts, settings)
- App: `frontend/src/features/admin/`, `frontend/src/app/admin/`
- Tests: `tests/integration/db/moderation.test.ts`, `tests/integration/live/moderation.live.test.ts`, `tests/e2e/admin.spec.ts`, `owner-listing.spec.ts`, `reports.spec.ts`
