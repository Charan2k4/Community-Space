-- =============================================================================
-- 0200 · Profiles and roles
--
-- One account can hold several capabilities (roles). Every account is a
-- 'seeker'; 'owner' and 'organization_representative' can be added at
-- registration or later from the profile page. 'admin' can only be granted
-- with elevated database access (SQL editor / service role), never by a user.
-- =============================================================================

create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  full_name        text not null default '' check (char_length(full_name) <= 120),
  email            text not null check (char_length(email) <= 320),
  phone            text check (phone is null or char_length(phone) <= 30),
  general_location text check (general_location is null or char_length(general_location) <= 120),
  profile_photo    text check (profile_photo is null or char_length(profile_photo) <= 500),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.profiles is
  'Public-facing account details. One row per auth user, created automatically on sign-up.';
comment on column public.profiles.email is
  'Copied from auth.users and kept in sync by trigger. Not editable through the API.';
comment on column public.profiles.profile_photo is
  'Storage path inside the profile-photos bucket ({user_id}/{file}).';

create unique index profiles_email_lower_idx on public.profiles (lower(email));

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

create table public.user_roles (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

comment on table public.user_roles is
  'Capabilities held by each account. Writes only via add_my_role() or privileged SQL.';

-- -----------------------------------------------------------------------------
-- Sign-up trigger: create profile + roles from the (untrusted) sign-up metadata.
-- The metadata is user-controlled, so only whitelisted, non-admin roles are used.
-- -----------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_signup_role text := new.raw_user_meta_data ->> 'signup_role';
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    coalesce(new.email, ''),
    left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120),
    nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'phone', '')), 30), '')
  );

  insert into public.user_roles (user_id, role) values (new.id, 'seeker');

  if v_signup_role in ('owner', 'organization_representative') then
    insert into public.user_roles (user_id, role)
    values (new.id, v_signup_role::public.app_role)
    on conflict (user_id, role) do nothing;
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Keep profiles.email in sync when a user confirms an email change.
create or replace function private.sync_user_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
     set email = coalesce(new.email, '')
   where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function private.sync_user_email();

-- -----------------------------------------------------------------------------
-- Role helpers (SECURITY DEFINER so policies can use them without recursion).
-- auth.uid() is wrapped in a sub-select so it is evaluated once per statement.
-- -----------------------------------------------------------------------------
create or replace function private.has_role(p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
     where user_id = (select auth.uid()) and role = p_role
  );
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role('admin');
$$;

-- -----------------------------------------------------------------------------
-- RPC: add a capability to the signed-in account (never 'admin').
-- -----------------------------------------------------------------------------
create or replace function public.add_my_role(p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'You must be signed in.' using errcode = '42501';
  end if;
  if p_role = 'admin' then
    raise exception 'Administrator access cannot be self-assigned.' using errcode = '42501';
  end if;

  insert into public.user_roles (user_id, role)
  values (v_uid, p_role)
  on conflict (user_id, role) do nothing;
end;
$$;

comment on function public.add_my_role(public.app_role) is
  'Adds seeker / owner / organization_representative to the caller. Refuses admin.';
