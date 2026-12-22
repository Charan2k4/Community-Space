-- =============================================================================
-- 0600 · Favourites, Row Level Security policies and explicit API grants
--
-- Approach
--   * RLS is enabled on every table in the public schema.
--   * Table privileges are granted explicitly per table and per column, so the
--     schema is safe whether or not the project auto-exposes new tables.
--     Columns that only the server may set (status, verification, owner_id on
--     update, decision fields...) are simply not granted to API roles.
--   * State transitions with business rules (booking decisions, cancellations,
--     membership changes, deleting listings) go through SECURITY DEFINER
--     functions that authenticate and authorize the caller explicitly.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Favourites
-- -----------------------------------------------------------------------------
create table public.favorites (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  space_id   uuid not null references public.spaces (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, space_id)
);

create index favorites_space_idx on public.favorites (space_id);

-- -----------------------------------------------------------------------------
-- Profile visibility: yourself, admins, and people you have a booking
-- relationship or organization membership with.
-- -----------------------------------------------------------------------------
create or replace function private.can_view_profile(p_target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_target = (select auth.uid())
    -- Space managers see the people who sent requests for their spaces.
    or exists (
      select 1
        from public.bookings b
        join public.spaces s on s.id = b.space_id
       where b.requester_id = p_target
         and (s.owner_id = (select auth.uid())
              or (s.organization_id is not null and private.is_org_manager(s.organization_id)))
    )
    -- Requesters see the provider of a space once a booking is accepted.
    or exists (
      select 1
        from public.bookings b
        join public.spaces s on s.id = b.space_id
       where b.requester_id = (select auth.uid())
         and b.status = 'accepted'
         and s.owner_id = p_target
    )
    -- Members of the same organization see each other.
    or exists (
      select 1
        from public.organization_members m1
        join public.organization_members m2 on m2.organization_id = m1.organization_id
       where m1.user_id = (select auth.uid())
         and m2.user_id = p_target
    );
$$;

-- People who requested a space keep seeing its basic listing in their booking
-- history, even after the provider unpublishes or archives it.
create or replace function private.is_space_requester(p_space uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bookings
     where space_id = p_space and requester_id = (select auth.uid())
  );
$$;

-- -----------------------------------------------------------------------------
-- Enable RLS everywhere
-- -----------------------------------------------------------------------------
alter table public.profiles                  enable row level security;
alter table public.user_roles                enable row level security;
alter table public.organizations             enable row level security;
alter table public.organization_members      enable row level security;
alter table public.spaces                    enable row level security;
alter table public.space_photos              enable row level security;
alter table public.space_women_features      enable row level security;
alter table public.space_availability        enable row level security;
alter table public.space_unavailable_periods enable row level security;
alter table public.bookings                  enable row level security;
alter table public.favorites                 enable row level security;
alter table public.platform_settings         enable row level security;

-- -----------------------------------------------------------------------------
-- Reset API privileges on our tables, then grant exactly what is needed.
-- (Only affects the tables created by these migrations.)
-- -----------------------------------------------------------------------------
revoke all on table
  public.profiles, public.user_roles, public.organizations, public.organization_members,
  public.spaces, public.space_photos, public.space_women_features, public.space_availability,
  public.space_unavailable_periods, public.bookings, public.favorites, public.platform_settings
from anon, authenticated;

grant all on table
  public.profiles, public.user_roles, public.organizations, public.organization_members,
  public.spaces, public.space_photos, public.space_women_features, public.space_availability,
  public.space_unavailable_periods, public.bookings, public.favorites, public.platform_settings
to service_role;

-- profiles
grant select on public.profiles to authenticated;
grant update (full_name, phone, general_location, profile_photo) on public.profiles to authenticated;

-- user_roles (writes only via add_my_role)
grant select on public.user_roles to authenticated;

-- organizations
grant select on public.organizations to anon, authenticated;
grant insert (organization_name, organization_type, description, email, phone, location, website)
  on public.organizations to authenticated;
grant update (organization_name, organization_type, description, email, phone, location, website)
  on public.organizations to authenticated;
grant delete on public.organizations to authenticated;

-- organization_members (writes only via membership RPCs)
grant select on public.organization_members to authenticated;

-- spaces (deletion only via delete_space)
grant select on public.spaces to anon, authenticated;
grant insert (
  owner_id, organization_id, space_name, category, description, address, neighbourhood, city,
  state, postal_code, latitude, longitude, capacity, suitable_purposes, facilities, resources,
  pricing_type, price_amount, pricing_unit, currency, usage_rules, timezone, listing_status
) on public.spaces to authenticated;
grant update (
  organization_id, space_name, category, description, address, neighbourhood, city,
  state, postal_code, latitude, longitude, capacity, suitable_purposes, facilities, resources,
  pricing_type, price_amount, pricing_unit, currency, usage_rules, timezone, listing_status
) on public.spaces to authenticated;

-- space_photos
grant select on public.space_photos to anon, authenticated;
grant insert (space_id, storage_path, display_order) on public.space_photos to authenticated;
grant update (display_order) on public.space_photos to authenticated;
grant delete on public.space_photos to authenticated;

-- space_women_features (verification_status is never granted)
grant select on public.space_women_features to anon, authenticated;
grant insert (
  space_id, women_friendly, women_only, women_led_provider, washroom_available,
  childcare_available, menstrual_hygiene_available, privacy_features, security_features
) on public.space_women_features to authenticated;
grant update (
  women_friendly, women_only, women_led_provider, washroom_available,
  childcare_available, menstrual_hygiene_available, privacy_features, security_features
) on public.space_women_features to authenticated;

-- space_availability
grant select on public.space_availability to anon, authenticated;
grant insert (space_id, available_date, start_time, end_time, is_available)
  on public.space_availability to authenticated;
grant update (available_date, start_time, end_time, is_available)
  on public.space_availability to authenticated;
grant delete on public.space_availability to authenticated;

-- space_unavailable_periods (reasons are private to managers; the public
-- schedule comes from get_space_schedule())
grant select on public.space_unavailable_periods to authenticated;
grant insert (space_id, unavailable_date, start_time, end_time, reason)
  on public.space_unavailable_periods to authenticated;
grant update (unavailable_date, start_time, end_time, reason)
  on public.space_unavailable_periods to authenticated;
grant delete on public.space_unavailable_periods to authenticated;

-- bookings (status changes only via decide_booking / cancel_booking)
grant select on public.bookings to authenticated;
grant insert (
  space_id, requester_id, organization_id, booking_date, start_time, end_time, purpose,
  activity_description, expected_attendees, resources_required, additional_note
) on public.bookings to authenticated;

-- favorites
grant select, delete on public.favorites to authenticated;
grant insert (user_id, space_id) on public.favorites to authenticated;

-- platform_settings
grant select on public.platform_settings to anon, authenticated;
grant update (value, description) on public.platform_settings to authenticated;

-- -----------------------------------------------------------------------------
-- Policies
-- -----------------------------------------------------------------------------

-- profiles ---------------------------------------------------------------------
create policy "profiles_select_own_related_or_admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_admin() or private.can_view_profile(id));

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- user_roles -------------------------------------------------------------------
create policy "user_roles_select_own_or_admin"
  on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());

-- organizations ----------------------------------------------------------------
create policy "organizations_select_members_public_or_admin"
  on public.organizations for select to anon, authenticated
  using (
    created_by = (select auth.uid())
    or private.is_org_member(id)
    or private.org_has_published_space(id)
    or private.is_admin()
  );

create policy "organizations_insert_representatives"
  on public.organizations for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and private.has_role('organization_representative')
  );

create policy "organizations_update_org_admins"
  on public.organizations for update to authenticated
  using (private.is_org_admin(id))
  with check (private.is_org_admin(id));

create policy "organizations_delete_org_owners"
  on public.organizations for delete to authenticated
  using (private.org_role(id) = 'owner');

-- organization_members ---------------------------------------------------------
create policy "organization_members_select_members_or_admin"
  on public.organization_members for select to authenticated
  using (private.is_org_member(organization_id) or private.is_admin());

-- spaces -----------------------------------------------------------------------
create policy "spaces_select_published_managed_or_admin"
  on public.spaces for select to anon, authenticated
  using (
    listing_status = 'published'
    or owner_id = (select auth.uid())
    or (organization_id is not null and private.is_org_member(organization_id))
    or private.is_admin()
    or private.is_space_requester(id)
  );

create policy "spaces_insert_owners_or_org_managers"
  on public.spaces for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (
      (organization_id is null and private.has_role('owner'))
      or (organization_id is not null and private.is_org_manager(organization_id))
    )
  );

create policy "spaces_update_managers"
  on public.spaces for update to authenticated
  using (
    owner_id = (select auth.uid())
    or (organization_id is not null and private.is_org_manager(organization_id))
  )
  with check (
    owner_id = (select auth.uid())
    or (organization_id is not null and private.is_org_manager(organization_id))
  );

-- space_photos -----------------------------------------------------------------
create policy "space_photos_select_visible"
  on public.space_photos for select to anon, authenticated
  using (private.can_view_space(space_id));

create policy "space_photos_insert_managers"
  on public.space_photos for insert to authenticated
  with check (private.can_manage_space(space_id));

create policy "space_photos_update_managers"
  on public.space_photos for update to authenticated
  using (private.can_manage_space(space_id))
  with check (private.can_manage_space(space_id));

create policy "space_photos_delete_managers"
  on public.space_photos for delete to authenticated
  using (private.can_manage_space(space_id));

-- space_women_features ---------------------------------------------------------
create policy "space_women_features_select_visible"
  on public.space_women_features for select to anon, authenticated
  using (private.can_view_space(space_id));

create policy "space_women_features_insert_managers"
  on public.space_women_features for insert to authenticated
  with check (private.can_manage_space(space_id));

create policy "space_women_features_update_managers"
  on public.space_women_features for update to authenticated
  using (private.can_manage_space(space_id))
  with check (private.can_manage_space(space_id));

-- space_availability -----------------------------------------------------------
create policy "space_availability_select_visible"
  on public.space_availability for select to anon, authenticated
  using (private.can_view_space(space_id));

create policy "space_availability_insert_managers"
  on public.space_availability for insert to authenticated
  with check (private.can_manage_space(space_id));

create policy "space_availability_update_managers"
  on public.space_availability for update to authenticated
  using (private.can_manage_space(space_id))
  with check (private.can_manage_space(space_id));

create policy "space_availability_delete_managers"
  on public.space_availability for delete to authenticated
  using (private.can_manage_space(space_id));

-- space_unavailable_periods ----------------------------------------------------
create policy "space_unavailable_select_managers_or_admin"
  on public.space_unavailable_periods for select to authenticated
  using (private.can_manage_space(space_id) or private.is_admin());

create policy "space_unavailable_insert_managers"
  on public.space_unavailable_periods for insert to authenticated
  with check (private.can_manage_space(space_id));

create policy "space_unavailable_update_managers"
  on public.space_unavailable_periods for update to authenticated
  using (private.can_manage_space(space_id))
  with check (private.can_manage_space(space_id));

create policy "space_unavailable_delete_managers"
  on public.space_unavailable_periods for delete to authenticated
  using (private.can_manage_space(space_id));

-- bookings ---------------------------------------------------------------------
create policy "bookings_select_participants_or_admin"
  on public.bookings for select to authenticated
  using (
    requester_id = (select auth.uid())
    or private.can_manage_space(space_id)
    or (organization_id is not null and private.is_org_member(organization_id))
    or private.is_admin()
  );

create policy "bookings_insert_as_self"
  on public.bookings for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and (organization_id is null or private.is_org_member(organization_id))
  );

-- favorites --------------------------------------------------------------------
create policy "favorites_select_own"
  on public.favorites for select to authenticated
  using (user_id = (select auth.uid()));

create policy "favorites_insert_own_visible_space"
  on public.favorites for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_view_space(space_id));

create policy "favorites_delete_own"
  on public.favorites for delete to authenticated
  using (user_id = (select auth.uid()));

-- platform_settings ------------------------------------------------------------
create policy "platform_settings_select_all"
  on public.platform_settings for select to anon, authenticated
  using (true);

create policy "platform_settings_update_admin"
  on public.platform_settings for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());
