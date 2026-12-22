-- =============================================================================
-- Space location privacy
--
-- The exact location of a space (street address, postal code, map coordinates)
-- is not public. Only these people can see it:
--   * the people who manage the space (owner, organisation owner/admin/manager)
--   * platform admins
--   * a requester who has an ACCEPTED booking for the space
--
-- Everyone else, including anonymous visitors using the publishable key, can read
-- the rest of a published listing (name, neighbourhood, city, state, ...).
--
-- This is enforced with column privileges: SELECT on those four columns is not
-- granted to anon or authenticated. Authorised callers read the location
-- through public.get_space_location(), which checks the rules above.
-- Writes are unchanged: managers can still insert and update these columns.
-- =============================================================================

revoke select on table public.spaces from anon, authenticated;

grant select (
  id, owner_id, organization_id, space_name, category, description,
  neighbourhood, city, state, capacity, suitable_purposes, facilities, resources,
  pricing_type, price_amount, pricing_unit, currency, usage_rules, timezone,
  listing_status, search_vector, created_at, updated_at
) on public.spaces to anon, authenticated;

create or replace function public.get_space_location(p_space_id uuid)
returns table (
  address     text,
  postal_code text,
  latitude    double precision,
  longitude   double precision
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.address, s.postal_code, s.latitude, s.longitude
    from public.spaces s
   where s.id = p_space_id
     and (select auth.uid()) is not null
     and (
       private.can_manage_space(s.id)
       or private.is_admin()
       or exists (
         select 1
           from public.bookings b
          where b.space_id = s.id
            and b.requester_id = (select auth.uid())
            and b.status = 'accepted'
       )
     );
$$;

comment on function public.get_space_location(uuid) is
  'Street address, postal code and coordinates of a space: managers, admins and requesters with an accepted booking only. Returns no row otherwise.';

revoke execute on function public.get_space_location(uuid) from public, anon;
grant execute on function public.get_space_location(uuid) to authenticated;
