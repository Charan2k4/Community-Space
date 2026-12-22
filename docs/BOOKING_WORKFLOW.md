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
- **Protection.** A slot that contains an upcoming accepted booking can't be deleted, shortened or closed.

All times are wall-clock times in the **space's time zone** (default `Asia/Kolkata`). They are shown with that zone's label.

## 2. A seeker requests a time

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
- **Providers.** They see the booking under upcoming bookings.

## 5. Cancellation

| Who | Can cancel | Rules |
| --- | --- | --- |
| Requester | Their pending or accepted booking | Before it starts. The reason is optional. |
| Provider (space managers) | Accepted bookings only (pending requests are rejected instead) | Before it starts. A **reason is required** and shown to the requester. |

Cancelling an accepted booking releases the time immediately, so it can be requested again.

## Where it lives

| Piece | Location |
| --- | --- |
| Request form | `frontend/src/features/bookings/components/booking-request-form.tsx` |
| Time-window maths (merge, subtract, start and end options) | `frontend/src/lib/schedule.ts` (unit-tested) |
| Server Actions | `frontend/src/features/bookings/actions.ts`, `frontend/src/features/availability/actions.ts` |
| Rules, locks, constraints, RPCs | `backend/supabase/migrations/20261222000500_availability_and_bookings.sql` |
| Tests | `tests/integration/db/bookings.test.ts` (29), `tests/integration/live/bookings.live.test.ts` (9), `tests/e2e/booking-flow.spec.ts` |
