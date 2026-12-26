-- =============================================================================
-- 1600 · Booking outcomes, community impact, calendar states, search privacy,
--        organisation review and platform administration (Checkpoints 5-7)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- What actually happened at an accepted booking. expected_attendees is a plan
-- and is never counted as people reached.
-- -----------------------------------------------------------------------------
alter table public.bookings
  add column if not exists took_place boolean,
  add column if not exists actual_attendees integer,
  add column if not exists community_programme boolean,
  add column if not exists outcome_recorded_at timestamptz,
  add column if not exists outcome_recorded_by uuid references public.profiles (id) on delete set null;
alter table public.bookings add constraint bookings_outcome_consistent check (
  (took_place is null and actual_attendees is null and community_programme is null)
  or (took_place and actual_attendees >= 1 and community_programme is not null)
  or (not took_place and actual_attendees is null and community_programme is false)
);

create or replace function public.record_booking_outcome(
  p_booking_id uuid, p_took_place boolean, p_actual_attendees integer default null, p_community_programme boolean default false
) returns void language plpgsql security definer set search_path = '' as $$
declare v_booking public.bookings; v_manager boolean; v_capacity integer;
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if auth.uid() is null or not found then
    raise exception 'Booking not found, or you are not allowed to update it.' using errcode = '42501';
  end if;
  v_manager := private.can_manage_space(v_booking.space_id);
  if not (v_manager or v_booking.requester_id is not distinct from auth.uid()) then
    raise exception 'Booking not found, or you are not allowed to update it.' using errcode = '42501';
  end if;
  if v_booking.status <> 'accepted' or upper(v_booking.slot) > private.space_local_now(v_booking.space_id) then
    raise exception 'Attendance can be recorded after an accepted booking has finished.' using errcode = 'P0001';
  end if;
  if v_booking.took_place is not null and not v_manager then
    raise exception 'Attendance is already recorded. Ask the provider to correct it.' using errcode = 'P0001';
  end if;
  if p_took_place is null then raise exception 'Say whether the activity took place.' using errcode = 'P0001'; end if;
  if p_took_place then
    select capacity into v_capacity from public.spaces where id = v_booking.space_id;
    if p_actual_attendees is null or p_actual_attendees < 1 then
      raise exception 'Enter how many people attended.' using errcode = 'P0001';
    elsif p_actual_attendees > v_capacity then
      raise exception 'This space holds up to % people. Enter the number who attended.', v_capacity using errcode = 'P0001';
    end if;
  end if;
  update public.bookings
     set took_place = p_took_place,
         actual_attendees = case when p_took_place then p_actual_attendees end,
         community_programme = p_took_place and coalesce(p_community_programme, false),
         outcome_recorded_at = now(), outcome_recorded_by = auth.uid()
   where id = p_booking_id;
end;
$$;

-- Organisations that take part: they share an approved space or had a booking accepted.
create or replace function private.active_organization_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select o.id from public.organizations o
   where o.verification_status <> 'rejected'
     and (exists (select 1 from public.spaces s where s.organization_id = o.id and s.listing_status = 'published')
       or exists (select 1 from public.bookings b where b.organization_id = o.id and b.status = 'accepted'));
$$;

create or replace function public.get_community_impact()
returns table (spaces_shared bigint, organizations_supported bigint, programmes_hosted bigint, people_reached bigint)
language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.spaces where listing_status = 'published'),
         (select count(*) from private.active_organization_ids()),
         p.programmes, p.people
    from (select count(*) as programmes, coalesce(sum(actual_attendees), 0)::bigint as people
            from public.bookings
           where status = 'accepted' and took_place and community_programme) p;
$$;
comment on function public.get_community_impact() is
  'Homepage figures. Only totals, only recorded facts: see docs/BOOKING_WORKFLOW.md for each definition.';

-- -----------------------------------------------------------------------------
-- Calendar: the public schedule gains a "pending" kind.
-- -----------------------------------------------------------------------------
create or replace function public.get_space_schedule(
  p_space_id uuid,
  p_from date,
  p_to date
)
returns table (kind text, slot_date date, start_time time, end_time time)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.can_view_space(p_space_id) then
    raise exception 'Space not found.' using errcode = 'P0002';
  end if;
  if p_to < p_from then
    raise exception 'The end date must be on or after the start date.' using errcode = 'P0001';
  end if;
  if p_to - p_from > 120 then
    raise exception 'Please request at most 120 days at a time.' using errcode = 'P0001';
  end if;

  return query
    select 'available'::text, a.available_date, a.start_time, a.end_time
      from public.space_availability a
     where a.space_id = p_space_id
       and a.is_available
       and a.available_date between p_from and p_to
    union all
    select 'blocked'::text, u.unavailable_date,
           coalesce(u.start_time, time '00:00'), coalesce(u.end_time, time '24:00')
      from public.space_unavailable_periods u
     where u.space_id = p_space_id
       and u.unavailable_date between p_from and p_to
    union all
    select 'booked'::text, b.booking_date, b.start_time, b.end_time
      from public.bookings b
     where b.space_id = p_space_id
       and b.status = 'accepted'
       and b.booking_date between p_from and p_to
    union all
    -- Times other people have asked for. Information only: nothing is held.
    select distinct 'pending'::text, b.booking_date, b.start_time, b.end_time
      from public.bookings b
     where b.space_id = p_space_id
       and b.status = 'pending'
       and b.booking_date between p_from and p_to
       and lower(b.slot) > private.space_local_now(p_space_id)
    order by 2, 3;
end;
$$;

-- -----------------------------------------------------------------------------
-- Search: private address no longer searchable, verification expiry respected,
-- new "verified only" filter.
-- -----------------------------------------------------------------------------
drop function public.search_spaces(text, text, public.space_category[], public.space_purpose[], public.space_facility[], text[], integer, date, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean, uuid, text, integer, integer);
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
  p_offset             integer default 0,
  p_verified           boolean default false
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
      -- an expired verification is reported as self-declared again
      case when w.verification_status = 'verified' and w.verified_until > now() then 'verified'
           else 'self_reported' end::public.women_verification_status as women_verification_status,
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
        -- Whole PIN codes only, and never the street address: both are private, and
        -- partial matching would let anyone work them out one character at a time.
        or lower(replace(s.postal_code, ' ', '')) = lower(replace(pt.loc, ' ', ''))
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
      and (not coalesce(p_verified, false) or (w.verification_status = 'verified' and w.verified_until > now()))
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
-- Organisation verification
-- -----------------------------------------------------------------------------
create table public.organization_reviews (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  status          public.verification_status not null,
  comments        text check (comments is null or char_length(comments) <= 2000),
  created_at      timestamptz not null default now()
);
create index organization_reviews_org_idx on public.organization_reviews (organization_id, created_at desc);
alter table public.organization_reviews enable row level security;
revoke all on public.organization_reviews from anon, authenticated;
grant select on public.organization_reviews to authenticated;
grant all on public.organization_reviews to service_role;
create policy "organization_reviews_select" on public.organization_reviews for select to authenticated
  using (private.is_org_manager(organization_id) or (select private.is_admin()));

create or replace function private.guard_organization_write()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.organization_name := trim(new.organization_name);
  if auth.uid() is not null and not private.trusted_write() then
    if tg_op = 'INSERT' then
      new.verification_status := 'unverified';
      new.created_by := auth.uid();
    else
      new.created_by := old.created_by;
      -- Verification covers a specific identity: a new name or type needs a new check.
      new.verification_status := case
        when old.verification_status = 'verified'
         and (new.organization_name, new.organization_type) is distinct from (old.organization_name, old.organization_type)
        then 'unverified' else old.verification_status end;
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.request_organization_verification(p_organization_id uuid, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org public.organizations; v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if auth.uid() is null or not private.is_org_admin(p_organization_id) then
    raise exception 'Only organization owners and admins can ask for verification.' using errcode = '42501';
  end if;
  perform private.assert_not_restricted();
  if char_length(v_note) > 2000 then raise exception 'Keep the note under 2000 characters.' using errcode = 'P0001'; end if;
  select * into v_org from public.organizations where id = p_organization_id for update;
  if v_org.verification_status in ('pending', 'verified') then
    raise exception 'This organization is already %.', v_org.verification_status using errcode = 'P0001';
  end if;
  if coalesce(v_org.email, v_org.phone, v_org.website) is null or v_org.description is null then
    raise exception 'Add a description and a contact detail to the organization first.' using errcode = 'P0001';
  end if;
  perform set_config('app.trusted_write', 'on', true);
  update public.organizations set verification_status = 'pending' where id = p_organization_id;
  perform set_config('app.trusted_write', 'off', true);
  insert into public.organization_reviews (organization_id, status, comments) values (p_organization_id, 'pending', v_note);
  perform private.notify(private.admin_ids(), 'organization_verification_requested', 'Organisation to verify',
    format('%s asked for verification.', v_org.organization_name), 'organization', p_organization_id, 'admin');
end;
$$;

create or replace function public.review_organization(p_organization_id uuid, p_decision public.verification_status, p_comments text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin(); v_org public.organizations; v_comments text := nullif(trim(coalesce(p_comments, '')), '');
begin
  if p_decision is null or p_decision not in ('verified', 'rejected', 'unverified') then
    raise exception 'Unknown decision.' using errcode = 'P0001';
  end if;
  if p_decision <> 'verified' and v_comments is null then
    raise exception 'Tell the organisation the reason for this decision.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.organization_members where organization_id = p_organization_id and user_id = v_admin) then
    raise exception 'You belong to this organisation, so another administrator has to review it.' using errcode = '42501';
  end if;
  select * into v_org from public.organizations where id = p_organization_id for update;
  if not found then raise exception 'Organisation not found.' using errcode = 'P0002'; end if;
  if v_org.verification_status = p_decision then
    raise exception 'The organisation already has this status.' using errcode = 'P0001';
  end if;
  perform set_config('app.trusted_write', 'on', true);
  update public.organizations set verification_status = p_decision where id = p_organization_id;
  perform set_config('app.trusted_write', 'off', true);
  insert into public.organization_reviews (organization_id, status, comments) values (p_organization_id, p_decision, v_comments);
  perform private.audit('organization.' || p_decision::text, 'organization', p_organization_id, v_org.organization_name,
    jsonb_build_object('status', v_org.verification_status), jsonb_build_object('status', p_decision), jsonb_build_object('comments', v_comments));
  perform private.notify((select array_agg(user_id) from public.organization_members
                           where organization_id = p_organization_id and membership_role in ('owner', 'admin')),
    'organization_reviewed',
    case p_decision when 'verified' then 'Organisation verified' when 'rejected' then 'Organisation not verified' else 'Organisation verification removed' end,
    v_org.organization_name || coalesce(': ' || v_comments, ' is now verified.'), 'organization', p_organization_id, 'member');
end;
$$;

-- -----------------------------------------------------------------------------
-- Platform settings: categories / activities on offer, with an audit trail
-- -----------------------------------------------------------------------------
insert into public.platform_settings (key, value, description) values (
  'taxonomy', '{"disabled_categories": [], "disabled_purposes": []}',
  'Space types and activities that providers can no longer choose. Existing listings keep theirs.'
) on conflict (key) do nothing;

create or replace function private.guard_platform_settings()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.key = 'taxonomy' and (jsonb_typeof(new.value -> 'disabled_categories') is distinct from 'array'
                            or jsonb_typeof(new.value -> 'disabled_purposes') is distinct from 'array') then
    raise exception 'The category settings could not be read.' using errcode = 'P0001';
  end if;
  if auth.uid() is not null and new.value is distinct from old.value then
    perform private.audit('settings.modified', 'setting', null, new.key, old.value, new.value);
  end if;
  return new;
end;
$$;
create trigger platform_settings_guard before update on public.platform_settings
  for each row execute function private.guard_platform_settings();

-- -----------------------------------------------------------------------------
-- Accounts
-- -----------------------------------------------------------------------------
create or replace function public.set_account_restriction(p_user_id uuid, p_restricted boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin(); v_name text; v_existing public.account_restrictions; v_hidden integer := 0;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  select coalesce(nullif(full_name, ''), email) into v_name from public.profiles where id = p_user_id for update;
  if not found then raise exception 'Account not found.' using errcode = 'P0002'; end if;
  if p_restricted is null then raise exception 'Unknown action.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.user_roles where user_id = p_user_id and role = 'admin') then
    raise exception 'Administrator accounts cannot be restricted here.' using errcode = '42501';
  end if;
  select * into v_existing from public.account_restrictions where user_id = p_user_id;

  if p_restricted then
    if v_existing.user_id is not null then raise exception 'This account is already restricted.' using errcode = 'P0001'; end if;
    if char_length(coalesce(v_reason, '')) < 5 then raise exception 'Give a reason for the restriction.' using errcode = 'P0001'; end if;
    insert into public.account_restrictions (user_id, reason, restricted_by) values (p_user_id, v_reason, v_admin);
    -- Their own listings can no longer be managed, so take them off the site.
    -- Organisation listings stay: colleagues still manage those.
    perform set_config('app.trusted_write', 'on', true);
    update public.spaces set listing_status = 'unpublished'
     where owner_id = p_user_id and organization_id is null and listing_status = 'published';
    get diagnostics v_hidden = row_count;
    perform set_config('app.trusted_write', 'off', true);
    perform private.audit('account.restricted', 'account', p_user_id, v_name, '{"restricted": false}', '{"restricted": true}',
      jsonb_build_object('reason', v_reason, 'listings_unpublished', v_hidden));
    perform private.notify(array[p_user_id], 'account_restricted', 'Your account is restricted',
      'You can sign in and read your information, but not make changes. Reason: ' || v_reason, 'account', p_user_id, 'member');
  else
    if v_existing.user_id is null then raise exception 'This account is not restricted.' using errcode = 'P0001'; end if;
    delete from public.account_restrictions where user_id = p_user_id;
    perform private.audit('account.restored', 'account', p_user_id, v_name, '{"restricted": true}', '{"restricted": false}',
      jsonb_build_object('reason', v_reason, 'restricted_since', v_existing.created_at));
    perform private.notify(array[p_user_id], 'account_restored', 'Your account is active again',
      'You can use the platform as before. Listings that were hidden can be published again from My spaces.', 'account', p_user_id, 'member');
  end if;
end;
$$;

create or replace function public.admin_search_users(
  p_query text default null, p_role public.app_role default null, p_restricted boolean default null,
  p_limit integer default 20, p_offset integer default 0
) returns table (id uuid, full_name text, email text, roles public.app_role[], is_restricted boolean,
                 organization_count bigint, listing_count bigint, booking_count bigint, created_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
declare v_like text;
begin
  perform private.require_admin();
  v_like := '%' || replace(replace(replace(nullif(trim(p_query), ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return query
    select p.id, p.full_name, p.email,
           array(select r.role from public.user_roles r where r.user_id = p.id order by r.role),
           exists (select 1 from public.account_restrictions a where a.user_id = p.id),
           (select count(*) from public.organization_members m where m.user_id = p.id),
           (select count(*) from public.spaces s where s.owner_id = p.id and s.listing_status <> 'archived'),
           (select count(*) from public.bookings b where b.requester_id = p.id),
           p.created_at, count(*) over ()
      from public.profiles p
     where (v_like is null or p.full_name ilike v_like or p.email ilike v_like)
       and (p_role is null or exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = p_role))
       and (p_restricted is null or p_restricted = exists (select 1 from public.account_restrictions a where a.user_id = p.id))
     order by p.created_at desc, p.id
     limit least(greatest(coalesce(p_limit, 20), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- -----------------------------------------------------------------------------
-- Statistics. Every figure is a count of current rows; "women-friendly" etc.
-- count public listings only, archived listings are never counted.
-- -----------------------------------------------------------------------------
create or replace function public.get_admin_statistics()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'seekers', (select count(*) from public.user_roles where role = 'seeker'),
    'owners', (select count(*) from public.user_roles where role = 'owner'),
    'restricted_users', (select count(*) from public.account_restrictions),
    'organizations', (select count(*) from public.organizations),
    'active_organizations', (select count(*) from private.active_organization_ids()),
    'pending_organizations', (select count(*) from public.organizations where verification_status = 'pending'),
    'listings', (select count(*) from public.spaces where listing_status <> 'archived'),
    'approved_listings', (select count(*) from public.spaces where approved_at is not null and listing_status in ('published', 'unpublished')),
    'pending_listings', (select count(*) from public.spaces where listing_status = 'pending_approval'),
    'edited_listings', (select count(*) from public.spaces where listing_status = 'published' and edited_since_review),
    'bookings', (select count(*) from public.bookings),
    'bookings_by_status', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.bookings group by status) t),
    'listings_by_category', (select coalesce(jsonb_object_agg(category, n), '{}') from
        (select category, count(*) n from public.spaces where listing_status = 'published' group by category) t),
    'women_friendly', (select count(*) from public.spaces s join public.space_women_features w on w.space_id = s.id
                        where s.listing_status = 'published' and w.women_friendly),
    'women_only', (select count(*) from public.spaces s join public.space_women_features w on w.space_id = s.id
                    where s.listing_status = 'published' and w.women_only),
    'verified', (select count(*) from public.spaces s join public.space_women_features w on w.space_id = s.id
                  where s.listing_status = 'published' and w.verification_status = 'verified' and w.verified_until > now()),
    'pending_verifications', (select count(*) from public.verification_requests where status in ('pending', 'under_review')),
    'reports', (select count(*) from public.reports),
    'open_reports', (select count(*) from public.reports where status in ('submitted', 'under_review')),
    'reported_listings', (select count(distinct space_id) from public.reports where status in ('submitted', 'under_review')),
    'reports_by_category', (select coalesce(jsonb_object_agg(category, n), '{}') from (select category, count(*) n from public.reports group by category) t)
  );
end;
$$;

create or replace function public.get_admin_monthly_activity(p_months integer default 6)
returns table (month date, new_users bigint, new_listings bigint, booking_requests bigint, bookings_accepted bigint, new_reports bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
    with months as (
      select g::date as m, (g + interval '1 month')::date as n
        from generate_series(date_trunc('month', now() at time zone 'Asia/Kolkata')
                               - make_interval(months => least(greatest(coalesce(p_months, 6), 1), 24) - 1),
                             date_trunc('month', now() at time zone 'Asia/Kolkata'), interval '1 month') g
    )
    select m.m,
      (select count(*) from public.profiles x where (x.created_at at time zone 'Asia/Kolkata') >= m.m and (x.created_at at time zone 'Asia/Kolkata') < m.n),
      (select count(*) from public.spaces x where x.listing_status <> 'archived' and (x.created_at at time zone 'Asia/Kolkata') >= m.m and (x.created_at at time zone 'Asia/Kolkata') < m.n),
      (select count(*) from public.bookings x where (x.created_at at time zone 'Asia/Kolkata') >= m.m and (x.created_at at time zone 'Asia/Kolkata') < m.n),
      (select count(*) from public.bookings x where x.status = 'accepted' and (x.created_at at time zone 'Asia/Kolkata') >= m.m and (x.created_at at time zone 'Asia/Kolkata') < m.n),
      (select count(*) from public.reports x where (x.created_at at time zone 'Asia/Kolkata') >= m.m and (x.created_at at time zone 'Asia/Kolkata') < m.n)
    from months m order by m.m;
end;
$$;

-- -----------------------------------------------------------------------------
-- Function privileges (same approach as migration 0700)
-- -----------------------------------------------------------------------------
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on all functions in schema private to anon, authenticated, service_role;
-- Writers of notifications, audit records and the trusted flag are for other
-- definer functions only.
revoke execute on function
  private.notify(uuid[], public.notification_type, text, text, text, uuid, text),
  private.audit(text, text, uuid, text, jsonb, jsonb, jsonb),
  private.admin_ids(), private.space_manager_ids(uuid), private.declared_women_features(uuid)
from anon, authenticated;

revoke execute on function
  public.review_listing(uuid, text, text),
  public.start_verification_request(uuid, public.verification_claim),
  public.save_verification_answers(uuid, jsonb, text),
  public.submit_verification_request(uuid),
  public.withdraw_verification_request(uuid),
  public.start_verification_review(uuid),
  public.decide_verification_request(uuid, public.verification_request_status, text, text[], integer),
  public.revoke_verification(uuid, text),
  public.submit_report(public.report_category, text, uuid, uuid),
  public.update_report(uuid, public.report_status, text, text, text),
  public.send_enquiry(uuid, text), public.reply_to_enquiry(uuid, text), public.get_enquiry_senders(uuid[]),
  public.record_booking_outcome(uuid, boolean, integer, boolean),
  public.request_organization_verification(uuid, text),
  public.review_organization(uuid, public.verification_status, text),
  public.set_account_restriction(uuid, boolean, text),
  public.admin_search_users(text, public.app_role, boolean, integer, integer),
  public.get_admin_statistics(), public.get_admin_monthly_activity(integer),
  public.get_community_impact(),
  public.search_spaces(text, text, public.space_category[], public.space_purpose[], public.space_facility[], text[], integer, date, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean, uuid, text, integer, integer, boolean)
from public, anon, authenticated;

grant execute on function
  public.review_listing(uuid, text, text),
  public.start_verification_request(uuid, public.verification_claim),
  public.save_verification_answers(uuid, jsonb, text),
  public.submit_verification_request(uuid),
  public.withdraw_verification_request(uuid),
  public.start_verification_review(uuid),
  public.decide_verification_request(uuid, public.verification_request_status, text, text[], integer),
  public.revoke_verification(uuid, text),
  public.submit_report(public.report_category, text, uuid, uuid),
  public.update_report(uuid, public.report_status, text, text, text),
  public.send_enquiry(uuid, text), public.reply_to_enquiry(uuid, text), public.get_enquiry_senders(uuid[]),
  public.record_booking_outcome(uuid, boolean, integer, boolean),
  public.request_organization_verification(uuid, text),
  public.review_organization(uuid, public.verification_status, text),
  public.set_account_restriction(uuid, boolean, text),
  public.admin_search_users(text, public.app_role, boolean, integer, integer),
  public.get_admin_statistics(), public.get_admin_monthly_activity(integer)
to authenticated, service_role;

grant execute on function
  public.get_community_impact(),
  public.search_spaces(text, text, public.space_category[], public.space_purpose[], public.space_facility[], text[], integer, date, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean, uuid, text, integer, integer, boolean)
to anon, authenticated, service_role;
