-- =============================================================================
-- 1000 · Grouped activity taxonomy and the Training centre category
--        (student feedback, December 2026)
--
-- The listing form and the Explore Spaces filters now share one grouped
-- activity taxonomy (frontend/src/lib/taxonomy.ts):
--   * General community activities
--   * Women-focused activities
--   * NGO and community programmes
-- A few activities in that taxonomy had no stored value yet, and the homepage
-- links to a "Training Centres" category. This migration adds those values.
--
-- Safety: ADDITIVE ONLY. No value is renamed or dropped, so every existing
-- listing, booking and search keeps working unchanged. search_spaces() takes
-- space_purpose[] / space_category[] arguments, so the new values are
-- searchable without any function change. (PostgreSQL 12+ allows ADD VALUE
-- inside a transaction; the new values are not used in this migration.)
-- =============================================================================

-- Women-focused activities: networking specifically for women (the existing
-- 'networking' value stays as the general "Networking events").
alter type public.space_purpose add value if not exists 'womens_networking';

-- NGO and community programmes.
alter type public.space_purpose add value if not exists 'ngo_workshop';
alter type public.space_purpose add value if not exists 'community_outreach';
alter type public.space_purpose add value if not exists 'social_awareness';
alter type public.space_purpose add value if not exists 'incubation_mentoring';

-- Space category used by the homepage "Training Centres" collection.
alter type public.space_category add value if not exists 'training_centre' after 'workshop_space';
