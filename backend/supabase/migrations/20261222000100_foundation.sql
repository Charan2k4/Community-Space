-- =============================================================================
-- 0100 · Foundation: extensions, private schema, enum types, shared helpers
-- Community Space-Sharing Platform
--
-- Safe to apply to an existing project: only CREATE statements, guarded with
-- IF NOT EXISTS where PostgreSQL supports it. Nothing is dropped or reset.
-- =============================================================================

-- Extensions live in the dedicated "extensions" schema (Supabase convention).
--   btree_gist : lets a GiST exclusion constraint combine "space_id =" with
--                "time range overlaps", which is how double bookings are made
--                impossible at the database level.
--   pg_trgm    : trigram indexes so partial-word searches (ILIKE '%hal%') stay fast.
create extension if not exists btree_gist with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- "private" holds helper functions used by RLS policies and triggers.
-- It is NOT exposed through the Data API, so these functions cannot be called
-- directly as RPC endpoints, but policies evaluated for API users can use them.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Enum types
-- Adding a value later is a cheap, non-destructive `alter type ... add value`.
-- -----------------------------------------------------------------------------
create type public.app_role as enum (
  'seeker',                      -- looks for and books spaces (every account)
  'owner',                       -- lists and manages own spaces
  'organization_representative', -- creates / represents organizations
  'admin'                        -- platform administrator (never self-assigned)
);

create type public.organization_type as enum (
  'ngo', 'housing_society', 'college', 'educational_institution',
  'community_organization', 'other'
);

create type public.verification_status as enum (
  'unverified', 'pending', 'verified', 'rejected'
);

create type public.membership_role as enum (
  'owner',   -- full control, including deleting the organization
  'admin',   -- edit organization profile, manage members and spaces
  'manager', -- create and manage the organization's spaces and bookings
  'member'   -- read-only access to the organization's private data
);

create type public.space_category as enum (
  'community_hall', 'classroom', 'meeting_room', 'auditorium', 'workshop_space',
  'office_space', 'open_ground', 'terrace', 'library', 'studio', 'kitchen', 'other'
);

-- Suitable purposes / intended activities, including women-focused activities.
create type public.space_purpose as enum (
  'workshop', 'meeting', 'training', 'education', 'community_event',
  'cultural_event', 'health_camp', 'sports_fitness', 'coworking', 'exhibition',
  'skill_development', 'financial_literacy', 'vocational_training',
  'entrepreneurship', 'self_help_group', 'networking', 'awareness_programme',
  'other'
);

create type public.space_facility as enum (
  'wifi', 'projector', 'sound_system', 'microphone', 'whiteboard', 'chairs',
  'tables', 'air_conditioning', 'fans', 'power_backup', 'drinking_water',
  'kitchen', 'parking', 'wheelchair_access', 'first_aid', 'stage', 'storage'
);

create type public.pricing_type as enum ('free', 'discounted', 'paid');

create type public.pricing_unit as enum (
  'hour', 'half_day', 'day', 'session', 'week', 'month'
);

create type public.listing_status as enum (
  'draft',       -- being prepared, only visible to its managers
  'published',   -- publicly discoverable and bookable
  'unpublished', -- temporarily hidden by its managers
  'archived'     -- "deleted" listing that is kept because it has booking history
);

-- Women-focused labels are self-reported by providers until a verification
-- workflow (Checkpoint 6) reviews them. The UI never calls a label "verified"
-- unless this status is 'verified'.
create type public.women_verification_status as enum (
  'self_reported', 'pending', 'verified', 'rejected'
);

create type public.privacy_feature as enum (
  'private_room', 'separate_entrance', 'curtained_area', 'women_staff_on_site',
  'restricted_entry', 'no_cctv_in_private_areas'
);

create type public.security_feature as enum (
  'cctv', 'security_guard', 'female_security_staff', 'well_lit_access',
  'emergency_contacts_displayed', 'near_public_transport', 'gated_premises'
);

create type public.booking_status as enum (
  'pending', 'accepted', 'rejected', 'cancelled'
);

-- -----------------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Safe text -> uuid conversion used by Storage policies (folder names).
create or replace function private.try_uuid(p_value text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return p_value::uuid;
exception
  when others then
    return null;
end;
$$;
