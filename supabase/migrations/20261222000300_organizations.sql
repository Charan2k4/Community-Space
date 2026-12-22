-- =============================================================================
-- 0300 · Organizations and memberships
-- =============================================================================

create table public.organizations (
  id                  uuid primary key default gen_random_uuid(),
  organization_name   text not null check (char_length(trim(organization_name)) between 2 and 160),
  organization_type   public.organization_type not null,
  description         text check (description is null or char_length(description) <= 4000),
  -- Organization contact details are shown publicly on the organization's
  -- published listings; the form labels them as public contact details.
  email               text check (email is null or char_length(email) <= 320),
  phone               text check (phone is null or char_length(phone) <= 30),
  location            text check (location is null or char_length(location) <= 200),
  website             text check (website is null or char_length(website) <= 300),
  created_by          uuid references public.profiles (id) on delete set null,
  verification_status public.verification_status not null default 'unverified',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index organizations_created_by_idx on public.organizations (created_by);

create table public.organization_members (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  membership_role public.membership_role not null default 'member',
  created_at      timestamptz not null default now(),
  unique (organization_id, user_id)
);

create index organization_members_user_idx on public.organization_members (user_id);

-- -----------------------------------------------------------------------------
-- Membership helpers used by RLS policies.
-- -----------------------------------------------------------------------------
create or replace function private.org_role(p_org uuid)
returns public.membership_role
language sql
stable
security definer
set search_path = ''
as $$
  select membership_role from public.organization_members
   where organization_id = p_org and user_id = (select auth.uid());
$$;

create or replace function private.is_org_member(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members
     where organization_id = p_org and user_id = (select auth.uid())
  );
$$;

-- owner / admin / manager may manage the organization's spaces and bookings
create or replace function private.is_org_manager(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members
     where organization_id = p_org
       and user_id = (select auth.uid())
       and membership_role in ('owner', 'admin', 'manager')
  );
$$;

-- owner / admin may edit the organization profile and its members
create or replace function private.is_org_admin(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members
     where organization_id = p_org
       and user_id = (select auth.uid())
       and membership_role in ('owner', 'admin')
  );
$$;

-- -----------------------------------------------------------------------------
-- Triggers
-- -----------------------------------------------------------------------------
create trigger organizations_set_updated_at
  before update on public.organizations
  for each row execute function private.set_updated_at();

-- Only administrators may change verification status or created_by.
create or replace function private.guard_organization_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not private.is_admin() and auth.uid() is not null then
      new.verification_status := 'unverified';
      new.created_by := auth.uid();
    end if;
  else
    if not private.is_admin() and auth.uid() is not null then
      new.verification_status := old.verification_status;
      new.created_by := old.created_by;
    end if;
  end if;
  new.organization_name := trim(new.organization_name);
  return new;
end;
$$;

create trigger organizations_guard_write
  before insert or update on public.organizations
  for each row execute function private.guard_organization_write();

-- The creator automatically becomes the organization's first owner.
create or replace function private.add_organization_creator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.created_by is not null then
    insert into public.organization_members (organization_id, user_id, membership_role)
    values (new.id, new.created_by, 'owner')
    on conflict (organization_id, user_id) do update set membership_role = 'owner';
  end if;
  return new;
end;
$$;

create trigger organizations_add_creator
  after insert on public.organizations
  for each row execute function private.add_organization_creator();

-- An organization must always keep at least one owner.
create or replace function private.guard_last_org_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.membership_role <> 'owner' then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' and new.membership_role = 'owner' then
    return new;
  end if;
  -- Organization itself is being deleted (cascade): allow.
  if not exists (select 1 from public.organizations where id = old.organization_id) then
    return coalesce(new, old);
  end if;
  if not exists (
    select 1 from public.organization_members
     where organization_id = old.organization_id
       and membership_role = 'owner'
       and id <> old.id
  ) then
    raise exception 'An organization must keep at least one owner. Make someone else an owner first.'
      using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger organization_members_guard_last_owner
  before update or delete on public.organization_members
  for each row execute function private.guard_last_org_owner();

-- -----------------------------------------------------------------------------
-- RPCs for membership management (organization owners / admins only).
-- -----------------------------------------------------------------------------
create or replace function public.add_organization_member(
  p_organization_id uuid,
  p_email text,
  p_role public.membership_role default 'member'
)
returns public.organization_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_target uuid;
  v_row public.organization_members;
begin
  if v_uid is null then
    raise exception 'You must be signed in.' using errcode = '42501';
  end if;
  if not private.is_org_admin(p_organization_id) then
    raise exception 'Only organization owners and admins can add members.' using errcode = '42501';
  end if;
  if p_role in ('owner', 'admin') and private.org_role(p_organization_id) <> 'owner' then
    raise exception 'Only organization owners can add owners or admins.' using errcode = '42501';
  end if;

  select id into v_target from public.profiles where lower(email) = lower(trim(p_email));
  if v_target is null then
    raise exception 'No registered account uses that email address. Ask them to sign up first.'
      using errcode = 'P0001';
  end if;

  if exists (select 1 from public.organization_members
              where organization_id = p_organization_id and user_id = v_target) then
    raise exception 'That person is already a member of this organization.' using errcode = 'P0001';
  end if;

  insert into public.organization_members (organization_id, user_id, membership_role)
  values (p_organization_id, v_target, p_role)
  returning * into v_row;

  -- People who help run an organization's spaces represent it on the platform.
  if p_role in ('owner', 'admin', 'manager') then
    insert into public.user_roles (user_id, role)
    values (v_target, 'organization_representative')
    on conflict (user_id, role) do nothing;
  end if;

  return v_row;
end;
$$;

create or replace function public.update_organization_member_role(
  p_member_id uuid,
  p_role public.membership_role
)
returns public.organization_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.organization_members;
  v_caller_role public.membership_role;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.' using errcode = '42501';
  end if;

  select * into v_member from public.organization_members where id = p_member_id for update;
  if not found then
    raise exception 'Membership not found.' using errcode = 'P0002';
  end if;

  v_caller_role := private.org_role(v_member.organization_id);
  if v_caller_role is null or v_caller_role not in ('owner', 'admin') then
    raise exception 'Only organization owners and admins can change member roles.' using errcode = '42501';
  end if;
  if v_caller_role <> 'owner'
     and (p_role in ('owner', 'admin') or v_member.membership_role in ('owner', 'admin')) then
    raise exception 'Only organization owners can change owner or admin roles.' using errcode = '42501';
  end if;

  update public.organization_members
     set membership_role = p_role
   where id = p_member_id
  returning * into v_member;

  if p_role in ('owner', 'admin', 'manager') then
    insert into public.user_roles (user_id, role)
    values (v_member.user_id, 'organization_representative')
    on conflict (user_id, role) do nothing;
  end if;

  return v_member;
end;
$$;

-- Owners/admins can remove members; anyone can remove themselves (leave).
create or replace function public.remove_organization_member(p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.organization_members;
  v_caller_role public.membership_role;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.' using errcode = '42501';
  end if;

  select * into v_member from public.organization_members where id = p_member_id for update;
  if not found then
    raise exception 'Membership not found.' using errcode = 'P0002';
  end if;

  if v_member.user_id <> auth.uid() then
    v_caller_role := private.org_role(v_member.organization_id);
    if v_caller_role is null or v_caller_role not in ('owner', 'admin') then
      raise exception 'Only organization owners and admins can remove members.' using errcode = '42501';
    end if;
    if v_caller_role <> 'owner' and v_member.membership_role in ('owner', 'admin') then
      raise exception 'Only organization owners can remove owners or admins.' using errcode = '42501';
    end if;
  end if;

  delete from public.organization_members where id = p_member_id;
end;
$$;
