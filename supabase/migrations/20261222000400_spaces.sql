-- =============================================================================
-- 0400 · Spaces, photos, women-focused features, platform settings
-- =============================================================================

create table public.spaces (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references public.profiles (id) on delete restrict,
  organization_id   uuid references public.organizations (id) on delete restrict,
  space_name        text not null check (char_length(trim(space_name)) between 3 and 120),
  category          public.space_category not null,
  description       text not null check (char_length(description) between 20 and 5000),
  address           text not null check (char_length(address) between 5 and 300),
  neighbourhood     text not null check (char_length(neighbourhood) between 2 and 120),
  city              text not null check (char_length(city) between 2 and 120),
  state             text not null check (char_length(state) between 2 and 120),
  postal_code       text not null check (postal_code ~ '^[A-Za-z0-9 -]{3,12}$'),
  latitude          double precision check (latitude is null or latitude between -90 and 90),
  longitude         double precision check (longitude is null or longitude between -180 and 180),
  capacity          integer not null check (capacity between 1 and 100000),
  suitable_purposes public.space_purpose[] not null default '{}',
  facilities        public.space_facility[] not null default '{}',
  -- Owner-defined bookable resources (e.g. "Projector", "50 chairs").
  -- Booking requests may only ask for resources listed here.
  resources         text[] not null default '{}' check (cardinality(resources) <= 30),
  pricing_type      public.pricing_type not null default 'free',
  price_amount      numeric(10, 2),
  pricing_unit      public.pricing_unit,
  currency          char(3) not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  usage_rules       text check (usage_rules is null or char_length(usage_rules) <= 4000),
  -- IANA time zone of the physical space. All availability and booking dates /
  -- times are wall-clock values in this zone (see docs/DATABASE.md).
  timezone          text not null default 'Asia/Kolkata',
  listing_status    public.listing_status not null default 'draft',
  search_vector     tsvector generated always as (
                      setweight(to_tsvector('english'::regconfig, coalesce(space_name, '')), 'A') ||
                      setweight(to_tsvector('english'::regconfig, coalesce(neighbourhood, '') || ' ' || coalesce(city, '') || ' ' || coalesce(state, '')), 'B') ||
                      setweight(to_tsvector('english'::regconfig, coalesce(description, '')), 'C')
                    ) stored,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint spaces_pricing_consistent check (
    (pricing_type = 'free' and coalesce(price_amount, 0) = 0 and pricing_unit is null)
    or
    (pricing_type in ('paid', 'discounted') and price_amount > 0 and pricing_unit is not null)
  ),
  constraint spaces_coordinates_pair check ((latitude is null) = (longitude is null))
);

comment on column public.spaces.listing_status is
  'draft/unpublished: private. published: discoverable + bookable. archived: removed but kept for booking history.';

create index spaces_owner_idx on public.spaces (owner_id);
create index spaces_organization_idx on public.spaces (organization_id);
create index spaces_status_created_idx on public.spaces (listing_status, created_at desc);
create index spaces_city_idx on public.spaces (lower(city));
create index spaces_search_idx on public.spaces using gin (search_vector);
create index spaces_name_trgm_idx on public.spaces using gin (space_name extensions.gin_trgm_ops);
create index spaces_city_trgm_idx on public.spaces using gin (city extensions.gin_trgm_ops);
create index spaces_neighbourhood_trgm_idx on public.spaces using gin (neighbourhood extensions.gin_trgm_ops);
create index spaces_purposes_idx on public.spaces using gin (suitable_purposes);
create index spaces_facilities_idx on public.spaces using gin (facilities);

-- -----------------------------------------------------------------------------
-- Space access helpers
-- -----------------------------------------------------------------------------
create or replace function private.can_manage_space(p_space uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.spaces s
     where s.id = p_space
       and (
         s.owner_id = (select auth.uid())
         or (s.organization_id is not null and private.is_org_manager(s.organization_id))
       )
  );
$$;

create or replace function private.can_view_space(p_space uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.spaces s
     where s.id = p_space
       and (
         s.listing_status = 'published'
         or s.owner_id = (select auth.uid())
         or (s.organization_id is not null and private.is_org_member(s.organization_id))
         or private.is_admin()
       )
  );
$$;

create or replace function private.org_has_published_space(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.spaces
     where organization_id = p_org and listing_status = 'published'
  );
$$;

-- -----------------------------------------------------------------------------
-- Space triggers
-- -----------------------------------------------------------------------------
create trigger spaces_set_updated_at
  before update on public.spaces
  for each row execute function private.set_updated_at();

create or replace function private.guard_space_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  new.space_name := trim(new.space_name);
  new.city := trim(new.city);
  new.neighbourhood := trim(new.neighbourhood);
  new.state := trim(new.state);
  new.suitable_purposes := coalesce(array(select distinct unnest(new.suitable_purposes)), '{}');
  new.facilities := coalesce(array(select distinct unnest(new.facilities)), '{}');
  -- Trim, drop blanks and duplicates, keep the owner's order.
  new.resources := coalesce(array(
    select t.r
      from (
        select trim(x) as r, min(ord) as o
          from unnest(new.resources) with ordinality as u(x, ord)
         where trim(x) <> ''
         group by trim(x)
      ) t
     order by t.o
  ), '{}');
  if exists (select 1 from unnest(new.resources) r where char_length(r) > 80) then
    raise exception 'Each resource name must be 80 characters or fewer.' using errcode = 'P0001';
  end if;
  if new.pricing_type = 'free' then
    new.price_amount := null;
    new.pricing_unit := null;
  end if;

  if tg_op = 'INSERT' then
    if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
      raise exception 'Unknown time zone "%".', new.timezone using errcode = 'P0001';
    end if;
  elsif new.timezone is distinct from old.timezone then
    if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
      raise exception 'Unknown time zone "%".', new.timezone using errcode = 'P0001';
    end if;
  end if;

  if tg_op = 'UPDATE' and v_uid is not null and not private.is_admin() then
    if new.owner_id is distinct from old.owner_id then
      raise exception 'The owner of a listing cannot be changed.' using errcode = '42501';
    end if;

    if new.organization_id is distinct from old.organization_id then
      -- Attaching to an organization requires manager rights in it.
      if new.organization_id is not null and not private.is_org_manager(new.organization_id) then
        raise exception 'You can only link a listing to an organization you manage.' using errcode = '42501';
      end if;
      -- Detaching from an organization: listing owner or organization admin only.
      if old.organization_id is not null
         and old.owner_id <> v_uid
         and not private.is_org_admin(old.organization_id) then
        raise exception 'Only the listing owner or an organization admin can remove it from the organization.'
          using errcode = '42501';
      end if;
    end if;
  end if;

  return new;
end;
$$;

create trigger spaces_guard_write
  before insert or update on public.spaces
  for each row execute function private.guard_space_write();

-- -----------------------------------------------------------------------------
-- Photos
-- -----------------------------------------------------------------------------
create table public.space_photos (
  id            uuid primary key default gen_random_uuid(),
  space_id      uuid not null references public.spaces (id) on delete cascade,
  storage_path  text not null unique check (char_length(storage_path) <= 500),
  display_order integer not null default 0 check (display_order >= 0),
  created_at    timestamptz not null default now()
);

create index space_photos_space_order_idx on public.space_photos (space_id, display_order);

create or replace function private.guard_space_photo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Photos must live in the space's own folder of the space-photos bucket.
  if split_part(new.storage_path, '/', 1) <> new.space_id::text then
    raise exception 'Photo path must start with the space id.' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT'
     and (select count(*) from public.space_photos where space_id = new.space_id) >= 10 then
    raise exception 'A listing can have at most 10 photos.' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and (new.space_id <> old.space_id or new.storage_path <> old.storage_path) then
    raise exception 'Only the display order of a photo can be changed.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger space_photos_guard
  before insert or update on public.space_photos
  for each row execute function private.guard_space_photo();

-- -----------------------------------------------------------------------------
-- Women-focused features (one row per space)
-- -----------------------------------------------------------------------------
create table public.space_women_features (
  id                          uuid primary key default gen_random_uuid(),
  space_id                    uuid not null unique references public.spaces (id) on delete cascade,
  women_friendly              boolean not null default false,
  women_only                  boolean not null default false,
  -- Self-declared by the provider. Never inferred from names or photos.
  women_led_provider          boolean not null default false,
  washroom_available          boolean not null default false,
  childcare_available         boolean not null default false,
  menstrual_hygiene_available boolean not null default false,
  privacy_features            public.privacy_feature[] not null default '{}',
  security_features           public.security_feature[] not null default '{}',
  verification_status         public.women_verification_status not null default 'self_reported',
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  constraint women_only_implies_friendly check (not women_only or women_friendly)
);

create index space_women_features_flags_idx
  on public.space_women_features (women_friendly, women_only, women_led_provider);

create trigger space_women_features_set_updated_at
  before update on public.space_women_features
  for each row execute function private.set_updated_at();

create or replace function private.guard_women_features()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.privacy_features := coalesce(array(select distinct unnest(new.privacy_features)), '{}');
  new.security_features := coalesce(array(select distinct unnest(new.security_features)), '{}');
  if new.women_only then
    new.women_friendly := true;
  end if;

  if auth.uid() is not null and not private.is_admin() then
    if tg_op = 'INSERT' then
      new.verification_status := 'self_reported';
    else
      new.space_id := old.space_id;
      -- A provider changing verified claims sends the record back to self-reported.
      if (new.women_friendly, new.women_only, new.women_led_provider, new.washroom_available,
          new.childcare_available, new.menstrual_hygiene_available,
          new.privacy_features, new.security_features)
         is distinct from
         (old.women_friendly, old.women_only, old.women_led_provider, old.washroom_available,
          old.childcare_available, old.menstrual_hygiene_available,
          old.privacy_features, old.security_features)
      then
        new.verification_status := 'self_reported';
      else
        new.verification_status := old.verification_status;
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger space_women_features_guard
  before insert or update on public.space_women_features
  for each row execute function private.guard_women_features();

-- Every space gets a women-features row so the UI can always update it.
create or replace function private.create_space_women_features()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.space_women_features (space_id) values (new.id)
  on conflict (space_id) do nothing;
  return new;
end;
$$;

create trigger spaces_create_women_features
  after insert on public.spaces
  for each row execute function private.create_space_women_features();

-- -----------------------------------------------------------------------------
-- Platform settings (configurable values such as the "low-cost" thresholds)
-- -----------------------------------------------------------------------------
create table public.platform_settings (
  key         text primary key check (key ~ '^[a-z][a-z0-9_]{1,63}$'),
  value       jsonb not null,
  description text,
  updated_at  timestamptz not null default now()
);

create trigger platform_settings_set_updated_at
  before update on public.platform_settings
  for each row execute function private.set_updated_at();

insert into public.platform_settings (key, value, description)
values (
  'affordability',
  jsonb_build_object(
    'currency', 'INR',
    'low_cost_max', jsonb_build_object(
      'hour', 300, 'half_day', 1000, 'day', 2000,
      'session', 800, 'week', 8000, 'month', 20000
    )
  ),
  'A paid or discounted listing counts as "low-cost" when its price is at or below the maximum for its pricing unit. Administrators can change these values.'
)
on conflict (key) do nothing;

-- Low-cost check used by search and by the app (reads the configurable thresholds).
create or replace function public.is_low_cost(
  p_pricing_type public.pricing_type,
  p_price_amount numeric,
  p_pricing_unit public.pricing_unit
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_pricing_type = 'free' then false
    when p_price_amount is null or p_pricing_unit is null then false
    else p_price_amount <= coalesce(
      (select (value -> 'low_cost_max' ->> p_pricing_unit::text)::numeric
         from public.platform_settings where key = 'affordability'),
      0
    )
  end;
$$;
