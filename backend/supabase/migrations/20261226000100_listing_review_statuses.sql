-- =============================================================================
-- 1100 · Listing review statuses (Checkpoint 7)
--
-- ADDITIVE ONLY. 'published' keeps its meaning (public and bookable) and is now
-- the "approved" state, so search, bookings and history are untouched.
-- These values are in their own migration because PostgreSQL does not allow a
-- new enum value to be used in the transaction that adds it.
-- =============================================================================
alter type public.listing_status add value if not exists 'pending_approval' after 'draft';
alter type public.listing_status add value if not exists 'changes_requested' after 'pending_approval';
alter type public.listing_status add value if not exists 'rejected' after 'changes_requested';
