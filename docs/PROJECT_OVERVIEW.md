# Project overview

## The problem

Many community halls, school classrooms, society clubhouses, office meeting rooms and terraces sit empty for much of the week. At the same time, NGOs, self-help groups, student clubs and neighbourhood initiatives struggle to find affordable, safe places to meet. This is especially true for groups running programmes for women, who often need:

- women-only or women-friendly spaces
- clean washrooms
- childcare
- privacy

**Community Space Bank** connects the two sides. Providers list spaces at free, discounted or low-cost rates. Community groups search, compare and request time slots. Providers stay in control by approving each request.

## Who uses it

| Role | How they get it | What they do |
| --- | --- | --- |
| **Space seeker** | Every account | Search and filter spaces, save favourites, request bookings, track and cancel requests |
| **Space owner** | Chosen at sign-up or switched on later | List spaces, upload photos, publish availability, accept or reject requests, block dates |
| **Organisation representative** | Chosen at sign-up or switched on later | Create an organisation profile (NGO, school, housing society, company…), invite members, list spaces for the organisation, book on its behalf |
| **Administrator** | Granted only by the platform team, never through sign-up | Approve listings, review verification requests and reports, manage users and organisations, settings, analytics and the audit log |

## What the platform does

1. **Foundation.**
   - Database schema and Supabase Auth with email confirmation.
   - Role-based access, with Row Level Security on every table.
   - Separate registration flows for the three public roles.
2. **Interface.**
   - Landing page, navigation, and explore and detail pages.
   - Seeker, owner and admin dashboards, responsive from mobile up.
3. **Listings and organisations.**
   - Full listing form: details, location, capacity, activities, facilities, resources, pricing and rules.
   - Draft and publish, photo uploads, and safe delete (archive when history exists).
   - Organisation profiles with member roles.
4. **Discovery.**
   - Full-text search with location, category, activity, facility, capacity, date-availability and price-tier filters.
   - Women-focused filters and collections.
   - Affordability thresholds that admins can configure.
   - Favourites.
5. **Bookings.**
   - Availability slots and blocked periods.
   - A request form that only offers open times, and owner decisions with a response.
   - Cancellation rules and status tracking.
   - A booking engine that cannot double-book, even under concurrent acceptance.
   - A calendar with available, pending, booked and unavailable days, and questions to the provider.
6. **Trust.**
   - Women-focused verification with a checklist, private evidence and an expiry date.
   - Reports about listings and bookings, and in-app notifications.
7. **Administration.**
   - Listing approval, verification review, reports, users, organisations, settings, analytics and an audit log.
8. **Release preparation.**
   - Tests of every role's workflow, a security review, a deployment guide and a read-only API.

## Privacy and safety principles

- **Location.** A space's street address and coordinates are shared only after a booking is **accepted**. The public sees the neighbourhood and city.
- **Personal details.** Contact details are visible only to the people in a booking relationship. Public schedules show "booked" without saying who booked.
- **Women-focused claims.** These are shown as declared by the provider. **Platform Verified** appears only after an administrator has reviewed the checklist and evidence. It is not a guarantee of safety, and owners can't give it to themselves.
- **Admin access.** It can't be requested or self-assigned.

## Not included

- A mobile app. The project is prepared for one: [FUTURE_MOBILE_APP_READINESS.md](FUTURE_MOBILE_APP_READINESS.md).
- Email or push notifications (notifications are in-app)
- Online payments, and public reviews or ratings

Current status: [PROJECT_PROGRESS.md](../PROJECT_PROGRESS.md).
