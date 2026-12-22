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
| **Administrator** | Granted only by the platform team, never through sign-up | Platform overview and affordability settings. Full moderation tools come in a later checkpoint. |

## What Checkpoints 1–5 deliver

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

## Privacy and safety principles

- **Location.** A space's street address and coordinates are shared only after a booking is **accepted**. The public sees the neighbourhood and city.
- **Personal details.** Contact details are visible only to the people in a booking relationship. Public schedules show "booked" without saying who booked.
- **Women-focused claims.** These are shown as **self-reported** until an administrator verifies them (verification is Checkpoint 6). Owners can't mark their own space as verified.
- **Admin access.** It can't be requested or self-assigned.

## Out of scope for this phase (Checkpoints 6–8)

- Verification of organisations and women-focused claims, with private document uploads
- Notifications (in-app and email)
- Reviews and ratings, reporting and moderation tools
- Analytics

Current status: [PROJECT_PROGRESS.md](../PROJECT_PROGRESS.md).
