-- =============================================================================
-- 0700 · Discovery (search), public host info, safe listing deletion,
--        and function execute privileges
-- =============================================================================

-- -----------------------------------------------------------------------------
-- search_spaces: database-side search, filtering, sorting and pagination.
-- Returns only published listings and only public columns.
-- total_count is the number of matches before LIMIT/OFFSET.
-- -----------------------------------------------------------------------------
create or replace function public.search_spaces(
  p_query              text default null,
  p_location           text default null,
  p_categories         public.space_category[] default null,
  p_purposes           public.space_purpose[] default null,
  p_facilities         public.space_facility[] default null,
  p_price_tiers        text[] default null,          -- any of: free, discounted, low_cost, paid
  p_min_capacity       integer default null,
  p_available_on       date default null,
  p_women_friendly     boolean default false,
  p_women_only         boolean default false,
  p_women_led          boolean default false,
  p_washroom           boolean default false,
  p_childcare          boolean default false,
  p_menstrual_hygiene  boolean default false,
  p_privacy            boolean default false,
  p_security           boolean default false,
  p_organization_id    uuid default null,
  p_sort               text default 'relevance',      -- relevance | newest | capacity_asc | capacity_desc | price_asc | name
  p_limit              integer default 12,
  p_offset             integer default 0
)
returns table (
  id                        uuid,
  space_name                text,
  category                  public.space_category,
  neighbourhood             text,
  city                      text,
  state                     text,
  capacity                  integer,
  pricing_type              public.pricing_type,
  price_amount              numeric,
  pricing_unit              public.pricing_unit,
  currency                  text,
  facilities                public.space_facility[],
  suitable_purposes         public.space_purpose[],
  cover_photo_path          text,
  women_friendly            boolean,
  women_only                boolean,
  women_led_provider        boolean,
  women_verification_status public.women_verification_status,
  organization_id           uuid,
  organization_name         text,
  is_low_cost               boolean,
  created_at                timestamptz,
  total_count               bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with params as (
    select
      nullif(trim(p_query), '') as q,
      nullif(trim(p_location), '') as loc,
      least(greatest(coalesce(p_limit, 12), 1), 50) as lim,
      greatest(coalesce(p_offset, 0), 0) as off
  ),
  patterns as (
    select
      p.*,
      case when p.q is null then null
           else websearch_to_tsquery('english'::regconfig, p.q) end as tsq,
      -- escape LIKE wildcards in user input
      case when p.q is null then null
           else '%' || replace(replace(replace(p.q, '\', '\\'), '%', '\%'), '_', '\_') || '%' end as q_like,
      case when p.loc is null then null
           else '%' || replace(replace(replace(p.loc, '\', '\\'), '%', '\%'), '_', '\_') || '%' end as loc_like
    from params p
  ),
  filtered as (
    select
      s.id, s.space_name, s.category, s.neighbourhood, s.city, s.state, s.capacity,
      s.pricing_type, s.price_amount, s.pricing_unit, s.currency::text as currency,
      s.facilities, s.suitable_purposes, s.organization_id, s.created_at,
      coalesce(w.women_friendly, false) as women_friendly,
      coalesce(w.women_only, false) as women_only,
      coalesce(w.women_led_provider, false) as women_led_provider,
      coalesce(w.verification_status, 'self_reported') as women_verification_status,
      case when pt.tsq is null then 0
           else ts_rank(s.search_vector, pt.tsq) end as rank
    from public.spaces s
    left join public.space_women_features w on w.space_id = s.id
    cross join patterns pt
    where s.listing_status = 'published'
      -- free-text: name, neighbourhood, city, description, activity, resources
      and (
        pt.q is null
        or s.search_vector @@ pt.tsq
        or s.space_name ilike pt.q_like
        or s.neighbourhood ilike pt.q_like
        or s.city ilike pt.q_like
        or exists (select 1 from unnest(s.suitable_purposes) sp
                    where replace(sp::text, '_', ' ') ilike pt.q_like)
        or exists (select 1 from unnest(s.resources) r where r ilike pt.q_like)
      )
      -- location
      and (
        pt.loc is null
        or s.city ilike pt.loc_like
        or s.neighbourhood ilike pt.loc_like
        or s.state ilike pt.loc_like
        or s.address ilike pt.loc_like
        or s.postal_code ilike pt.loc_like
      )
      and (p_categories is null or cardinality(p_categories) = 0 or s.category = any (p_categories))
      and (p_purposes is null or cardinality(p_purposes) = 0 or s.suitable_purposes && p_purposes)
      and (p_facilities is null or cardinality(p_facilities) = 0 or s.facilities @> p_facilities)
      and (p_min_capacity is null or s.capacity >= p_min_capacity)
      and (
        p_price_tiers is null or cardinality(p_price_tiers) = 0
        or ('free' = any (p_price_tiers) and s.pricing_type = 'free')
        or ('discounted' = any (p_price_tiers) and s.pricing_type = 'discounted')
        or ('paid' = any (p_price_tiers) and s.pricing_type = 'paid')
        or ('low_cost' = any (p_price_tiers)
            and public.is_low_cost(s.pricing_type, s.price_amount, s.pricing_unit))
      )
      and (not coalesce(p_women_friendly, false) or coalesce(w.women_friendly, false))
      and (not coalesce(p_women_only, false) or coalesce(w.women_only, false))
      and (not coalesce(p_women_led, false) or coalesce(w.women_led_provider, false))
      and (not coalesce(p_washroom, false) or coalesce(w.washroom_available, false))
      and (not coalesce(p_childcare, false) or coalesce(w.childcare_available, false))
      and (not coalesce(p_menstrual_hygiene, false) or coalesce(w.menstrual_hygiene_available, false))
      and (not coalesce(p_privacy, false) or cardinality(coalesce(w.privacy_features, '{}')) > 0)
      and (not coalesce(p_security, false) or cardinality(coalesce(w.security_features, '{}')) > 0)
      and (p_organization_id is null or s.organization_id = p_organization_id)
      -- available on a date: an open slot that is not entirely blocked or booked
      and (
        p_available_on is null
        or exists (
          select 1 from public.space_availability a
           where a.space_id = s.id
             and a.is_available
             and a.available_date = p_available_on
             and not exists (select 1 from public.space_unavailable_periods u
                              where u.space_id = s.id and u.slot @> a.slot)
             and not exists (select 1 from public.bookings b
                              where b.space_id = s.id and b.status = 'accepted' and b.slot @> a.slot)
        )
      )
  )
  select
    f.id, f.space_name, f.category, f.neighbourhood, f.city, f.state, f.capacity,
    f.pricing_type, f.price_amount, f.pricing_unit, f.currency, f.facilities, f.suitable_purposes,
    (select ph.storage_path from public.space_photos ph
      where ph.space_id = f.id
      order by ph.display_order, ph.created_at
      limit 1) as cover_photo_path,
    f.women_friendly, f.women_only, f.women_led_provider, f.women_verification_status,
    f.organization_id, o.organization_name,
    public.is_low_cost(f.pricing_type, f.price_amount, f.pricing_unit) as is_low_cost,
    f.created_at,
    count(*) over () as total_count
  from filtered f
  left join public.organizations o on o.id = f.organization_id
  order by
    case when p_sort = 'relevance' then f.rank end desc nulls last,
    case when p_sort = 'capacity_desc' then f.capacity end desc nulls last,
    case when p_sort = 'capacity_asc' then f.capacity end asc nulls last,
    case when p_sort = 'price_asc' then
      case when f.pricing_type = 'free' then 0 else f.price_amount end
    end asc nulls last,
    case when p_sort = 'name' then lower(f.space_name) end asc nulls last,
    f.created_at desc,
    f.id
  limit (select lim from params)
  offset (select off from params);
$$;

-- -----------------------------------------------------------------------------
-- get_space_host: the provider's public name for a visible listing.
-- Never returns email or phone.
-- -----------------------------------------------------------------------------
create or replace function public.get_space_host(p_space_id uuid)
returns table (full_name text, profile_photo text, member_since timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.can_view_space(p_space_id) then
    return;
  end if;
  return query
    select p.full_name, p.profile_photo, p.created_at
      from public.spaces s
      join public.profiles p on p.id = s.owner_id
     where s.id = p_space_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- delete_space: safe deletion that never destroys booking history.
--   * No bookings ever          -> the listing is deleted ('deleted').
--   * Has booking history       -> pending requests are cancelled and the listing
--                                  is archived ('archived').
--   * Upcoming accepted bookings -> refused until those bookings are cancelled.
-- Storage files of a deleted listing are removed by the application.
-- -----------------------------------------------------------------------------
create or replace function public.delete_space(p_space_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_space public.spaces;
begin
  if v_uid is null then
    raise exception 'You must be signed in.' using errcode = '42501';
  end if;

  select * into v_space from public.spaces where id = p_space_id for update;
  if not found or not private.can_manage_space(p_space_id) then
    raise exception 'Listing not found, or you are not allowed to delete it.' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.bookings b
     where b.space_id = p_space_id
       and b.status = 'accepted'
       and lower(b.slot) > now() at time zone v_space.timezone
  ) then
    raise exception 'This listing has upcoming accepted bookings. Cancel them (with a reason for the requester) before deleting the listing.'
      using errcode = 'P0001';
  end if;

  if exists (select 1 from public.bookings where space_id = p_space_id) then
    update public.bookings
       set status = 'cancelled',
           cancelled_at = now(),
           cancelled_by = v_uid,
           cancellation_reason = 'The listing was removed by its provider.'
     where space_id = p_space_id
       and status = 'pending';

    update public.spaces set listing_status = 'archived' where id = p_space_id;
    delete from public.favorites where space_id = p_space_id;
    return 'archived';
  end if;

  delete from public.spaces where id = p_space_id;
  return 'deleted';
end;
$$;

-- -----------------------------------------------------------------------------
-- Function privileges
-- PostgreSQL grants EXECUTE to PUBLIC by default, and Supabase may add default
-- grants for anon/authenticated. Lock everything down, then grant explicitly.
-- -----------------------------------------------------------------------------
revoke execute on all functions in schema private from public, anon, authenticated;
-- Policies evaluated for API roles call these helpers. The private schema is not
-- exposed through the Data API, so they cannot be invoked as RPC endpoints.
grant execute on all functions in schema private to anon, authenticated, service_role;

revoke execute on function
  public.add_my_role(public.app_role),
  public.add_organization_member(uuid, text, public.membership_role),
  public.update_organization_member_role(uuid, public.membership_role),
  public.remove_organization_member(uuid),
  public.decide_booking(uuid, public.booking_status, text),
  public.cancel_booking(uuid, text),
  public.get_space_schedule(uuid, date, date),
  public.is_low_cost(public.pricing_type, numeric, public.pricing_unit),
  public.search_spaces(text, text, public.space_category[], public.space_purpose[], public.space_facility[],
                       text[], integer, date, boolean, boolean, boolean, boolean, boolean, boolean,
                       boolean, boolean, uuid, text, integer, integer),
  public.get_space_host(uuid),
  public.delete_space(uuid)
from public, anon, authenticated;

-- signed-in users only
grant execute on function
  public.add_my_role(public.app_role),
  public.add_organization_member(uuid, text, public.membership_role),
  public.update_organization_member_role(uuid, public.membership_role),
  public.remove_organization_member(uuid),
  public.decide_booking(uuid, public.booking_status, text),
  public.cancel_booking(uuid, text),
  public.delete_space(uuid)
to authenticated, service_role;

-- public discovery
grant execute on function
  public.get_space_schedule(uuid, date, date),
  public.is_low_cost(public.pricing_type, numeric, public.pricing_unit),
  public.search_spaces(text, text, public.space_category[], public.space_purpose[], public.space_facility[],
                       text[], integer, date, boolean, boolean, boolean, boolean, boolean, boolean,
                       boolean, boolean, uuid, text, integer, integer),
  public.get_space_host(uuid)
to anon, authenticated, service_role;
