# Booking workflow

## Lifecycle

```
                 owner accepts                 requester or owner cancels
  ┌─────────┐  ───────────────►  ┌──────────┐  ─────────────────────────►  ┌───────────┐
  │ pending │                    │ accepted │                               │ cancelled │
  └─────────┘  ───────────────►  └──────────┘                               └───────────┘
    │   │        owner rejects   ┌──────────┐                                     ▲
    │   └──────────────────────► │ rejected │                                     │
    │                            └──────────┘                                     │
    └─────────────────────────── requester withdraws ─────────────────────────────┘

  A pending request whose start time has passed is shown as "Expired".
  It can no longer be accepted.
```

| Status | Meaning | Holds the slot? |
| --- | --- | --- |
| `pending` | Waiting for the provider | No. Several people may request the same time. |
| `accepted` | Confirmed | **Yes.** No other booking can be accepted for an overlapping time. |
| `rejected` | Declined by the provider, optionally with a message | No |
| `cancelled` | Withdrawn by the requester, or cancelled by the provider with a reason | No. The slot is released immediately. |
| *Expired* (display only) | Still `pending` in the database, but the start time has passed | No |

## 1. The owner publishes availability

On **Dashboard → My spaces → (space) → Availability**:

- **Add open times.** Choose a date range (up to 92 days at once, up to 365 days ahead), weekdays, and up to 6 time ranges per day. Presets cover common patterns, such as weekdays 9 AM–5 PM. Slots that overlap existing ones are skipped and reported.
- **Block time.** Block a whole day or part of a day, with an optional private note. Blocks can't overlap an accepted booking.
- **Change a time.** Open times can be edited in place, with the same protection as below.
- **Protection.** A slot that contains an upcoming accepted booking can't be deleted, shortened or closed.

All times are wall-clock times in the **space's time zone** (default `Asia/Kolkata`). They are shown with that zone's label.

### The availability calendar

The space page and the provider's availability page show the same calendar. Each day has one state, given in words as well as colour. Selecting a day lists its times.

| State | Meaning |
| --- | --- |
| Available | At least 30 minutes are free, and nobody else has asked for that day |
| Pending request | Still free, but someone has asked for part of the day. Others can ask too. |
| Booked | Opened by the provider, and now taken by accepted bookings |
| Unavailable | Not opened, blocked, or already over |

The data comes from `get_space_schedule()`, which returns `available`, `blocked`, `booked` and `pending` times without names or purposes. If it cannot be loaded, the page shows an error with a "Try again" button, never an empty calendar.

## 2. A seeker requests a time

**Questions first.** "Ask a question" on the space page sends an enquiry to the people who manage the space. It is not a booking and holds nothing. Replies appear under **Dashboard → Enquiries**. A person can send up to 20 enquiries a day.


On the space page (`/spaces/{id}`), a signed-in user sees the request form:

1. **Date.** The calendar enables only dates that still have free time.
2. **Start and end.** Times are offered in 30-minute steps. They are computed from open slots, minus blocked periods, accepted bookings and, for today, times already past.
3. **Details.**
   - purpose and activity description (at least 10 characters)
   - expected attendees (must fit the capacity)
   - resources (from the list the space offers)
   - optional organisation (if the user is a member)
   - an optional note
4. **Submit.** The request is created as **pending**. The seeker lands on `/dashboard/requests/{id}`, with the message "Your request has been sent".

The database repeats every check, so a crafted request can't bypass them (`validate_booking_insert`):

- start before end, at least 15 minutes long
- in the future in the space's time zone, at most 365 days ahead
- the space is published, and the requester doesn't manage it
- attendees within capacity, and only resources the space offers
- fully inside open availability, not blocked, not overlapping an accepted booking
- no overlapping pending request by the same person for the same space
- booking for an organisation requires membership
- `status` is forced to `pending`, whatever the client sends

## 3. The provider decides

The request appears under **Dashboard → Booking requests** with a pending count. On the detail page, the provider sees:

- the requester's name and contact details, which are visible because of the booking relationship
- the activity and resources
- a warning when the request overlaps other requests or an accepted booking

They can **Accept** or **Reject**, with an optional message. Accept is disabled when the time overlaps a booking they already accepted.

`decide_booking()` performs the decision atomically:

1. It locks the booking row, then the space row (`FOR UPDATE`).
2. It re-checks that the request is still pending, still in the future, still inside availability, and not blocked or overlapping. It also re-checks the space is still published and the capacity still fits.
3. It sets the status, response and decision time.

**Concurrency guarantee:**

- Two managers accepting overlapping requests at the same moment are serialised by the space-row lock. The second gets "This time slot has already been booked."
- The exclusion constraint `bookings_no_overlapping_accepted` is the final safeguard. Overlapping accepted bookings can't exist even if application code has a bug.
- This is verified locally (lock-wait test, constraint test) and on the hosted project: two simultaneous accepts, exactly one succeeds.

## 4. After acceptance

- **Requester.** They see **Accepted**, the provider's response, the **full address**, and the provider's contact details. Before acceptance, only the neighbourhood and city are shown.
- **Public schedule.** It shows the time as **booked**, without saying who booked or why.
- **Providers.** They see the booking on their dashboard under "Upcoming accepted bookings", with the requester, time, activity and number of people.
- **Notifications.** Sending, accepting, declining and cancelling each notify the people concerned (see [NOTIFICATION_SYSTEM.md](NOTIFICATION_SYSTEM.md)).
- **Problems.** Either side can report the booking to the administrators.

## 5. Cancellation

| Who | Can cancel | Rules |
| --- | --- | --- |
| Requester | Their pending or accepted booking | Before it starts. The reason is optional. |
| Provider (space managers) | Accepted bookings only (pending requests are rejected instead) | Before it starts. A **reason is required** and shown to the requester. |

Cancelling an accepted booking releases the time immediately, so it can be requested again.

## 6. After the activity: recorded attendance

Expected attendance is a plan. Once an accepted booking has finished, the requester or the provider can record what happened on the booking page:

- whether the activity took place;
- how many people came (at least 1, at most the space's capacity);
- whether it was a community programme.

If the requester recorded it, only the provider can correct it.

## 7. Community Impact figures

The homepage shows four totals from `get_community_impact()`. They are counted when the page opens, and nothing is estimated.

| Figure | Exactly what is counted |
| --- | --- |
| Spaces shared | Listings that are published now |
| Organisations supported | Organisations that are not rejected, and have a published space or an accepted booking |
| Programmes hosted | Accepted bookings recorded as having taken place **and** marked as a community programme |
| People reached | The recorded number of people at those programmes, added up. Someone who attends twice is counted twice. |

Expected attendance is never used. A figure without data yet says so instead of showing a made-up number, and if the totals cannot be loaded the section says that.

## Where it lives

| Piece | Location |
| --- | --- |
| Request form | `frontend/src/features/bookings/components/booking-request-form.tsx` |
| Calendar | `frontend/src/features/availability/components/state-calendar.tsx`, `availability-calendar.tsx`, `availability-manager.tsx` |
| Enquiries | `frontend/src/features/enquiries/` |
| Time-window maths (merge, subtract, start and end options) | `frontend/src/lib/schedule.ts` (unit-tested) |
| Server Actions | `frontend/src/features/bookings/actions.ts`, `frontend/src/features/availability/actions.ts` |
| Rules, locks, constraints, RPCs | `backend/supabase/migrations/20261222000500_availability_and_bookings.sql`; pending times, attendance and impact in `20261226000600_impact_search_and_administration.sql`; enquiries in `20261226000500_reports_and_enquiries.sql` |
| Tests | `tests/integration/db/bookings.test.ts`, `verification-reports.test.ts` (attendance, enquiries), `tests/integration/live/bookings.live.test.ts`, `tests/e2e/booking-flow.spec.ts`, `attendance.spec.ts` |
