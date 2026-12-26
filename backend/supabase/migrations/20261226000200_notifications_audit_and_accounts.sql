-- =============================================================================
-- 1200 · Notifications, administrator audit log, account restrictions
--        (Checkpoints 6 and 7)
--
-- Notifications are written by triggers in the SAME transaction as the event
-- they describe: if the booking / decision / report is saved, so is the
-- notification, and if the notification cannot be written the event rolls back.
-- =============================================================================

-- Privileged functions set this transaction-local flag before writing columns
-- that ordinary callers may not change. API callers cannot set it: set_config()
-- is not exposed through the Data API.
create or replace function private.trusted_write()
returns boolean language sql stable set search_path = '' as $$
  select coalesce(current_setting('app.trusted_write', true), '') = 'on';
$$;

create or replace function private.require_admin()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.is_admin() then
    raise exception 'Only platform administrators can do that.' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

-- -----------------------------------------------------------------------------
-- Notifications
-- -----------------------------------------------------------------------------
create type public.notification_type as enum (
  'booking_submitted', 'booking_requested', 'booking_accepted', 'booking_rejected', 'booking_cancelled',
  'listing_submitted', 'listing_updated', 'listing_approved', 'listing_changes_requested', 'listing_rejected',
  'verification_submitted', 'verification_under_review', 'verification_approved',
  'verification_changes_requested', 'verification_rejected',
  'report_submitted', 'report_updated',
  'organization_verification_requested', 'organization_reviewed',
  'enquiry_received', 'enquiry_answered',
  'account_restricted', 'account_restored'
);

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  type        public.notification_type not null,
  title       text not null check (char_length(title) between 1 and 160),
  message     text not null check (char_length(message) between 1 and 600),
  -- What the notification is about, in client-neutral terms. Each client (web
  -- now, possibly mobile later) turns this into its own link.
  entity_type text not null check (entity_type in ('booking', 'space', 'verification', 'report', 'organization', 'enquiry', 'account')),
  entity_id   uuid,
  audience    text not null check (audience in ('requester', 'manager', 'admin', 'reporter', 'member')),
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant all on public.notifications to service_role;

create policy "notifications_select_own" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notifications_mark_own" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function private.notify(
  p_users uuid[], p_type public.notification_type, p_title text, p_message text,
  p_entity_type text, p_entity_id uuid, p_audience text
) returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, title, message, entity_type, entity_id, audience)
  select u, p_type, left(p_title, 160), left(p_message, 600), p_entity_type, p_entity_id, p_audience
    from (select distinct unnest(p_users) as u) t
   where u is not null;
$$;

create or replace function private.admin_ids()
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}') from public.user_roles where role = 'admin';
$$;

-- Everyone who can manage a space: its owner and its organisation's managers.
create or replace function private.space_manager_ids(p_space uuid)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct u), '{}') from (
    select s.owner_id as u from public.spaces s where s.id = p_space
    union
    select m.user_id from public.spaces s
      join public.organization_members m on m.organization_id = s.organization_id
     where s.id = p_space and m.membership_role in ('owner', 'admin', 'manager')
  ) t;
$$;

-- Booking events -------------------------------------------------------------
create or replace function private.notify_booking_event()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_space text; v_who text; v_when text;
begin
  select space_name into v_space from public.spaces where id = new.space_id;
  select coalesce(nullif(full_name, ''), 'A community member') into v_who from public.profiles where id = new.requester_id;
  v_who := coalesce(v_who, 'A community member');
  v_when := to_char(new.booking_date, 'FMDD Mon YYYY') || ', ' || to_char(new.start_time, 'HH24:MI') || '–' || to_char(new.end_time, 'HH24:MI');

  if tg_op = 'INSERT' then
    perform private.notify(array[new.requester_id], 'booking_submitted', 'Booking request sent',
      format('Your request for %s on %s is waiting for the provider.', v_space, v_when), 'booking', new.id, 'requester');
    perform private.notify(private.space_manager_ids(new.space_id), 'booking_requested', 'New booking request',
      format('%s asked for %s on %s.', v_who, v_space, v_when), 'booking', new.id, 'manager');
    return new;
  end if;

  if new.status is not distinct from old.status then return new; end if;

  if new.status = 'accepted' then
    perform private.notify(array[new.requester_id], 'booking_accepted', 'Booking accepted',
      format('Your booking for %s on %s is confirmed.', v_space, v_when)
        || case when new.owner_response is not null then ' The provider added a message.' else '' end,
      'booking', new.id, 'requester');
  elsif new.status = 'rejected' then
    perform private.notify(array[new.requester_id], 'booking_rejected', 'Booking not accepted',
      format('Your request for %s on %s was declined.', v_space, v_when)
        || case when new.owner_response is not null then ' The provider added a message.' else '' end,
      'booking', new.id, 'requester');
  elsif new.status = 'cancelled' then
    if new.cancelled_by is not distinct from new.requester_id then
      perform private.notify(private.space_manager_ids(new.space_id), 'booking_cancelled', 'Booking cancelled',
        format('%s cancelled their booking for %s on %s.', v_who, v_space, v_when), 'booking', new.id, 'manager');
    else
      perform private.notify(array[new.requester_id], 'booking_cancelled', 'Booking cancelled',
        format('The provider cancelled your booking for %s on %s.', v_space, v_when), 'booking', new.id, 'requester');
    end if;
  end if;
  return new;
end;
$$;
create trigger bookings_notify after insert or update of status on public.bookings
  for each row execute function private.notify_booking_event();

-- -----------------------------------------------------------------------------
-- Administrator audit log: written only by the functions and triggers below.
-- admin_name is a snapshot, so the trail stays readable if an account is removed.
-- -----------------------------------------------------------------------------
create table public.admin_audit_logs (
  id             bigint generated always as identity primary key,
  admin_id       uuid,
  admin_name     text not null default '',
  action         text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  entity_type    text not null,
  entity_id      uuid,
  entity_label   text not null default '',
  previous_state jsonb,
  new_state      jsonb,
  context        jsonb,
  created_at     timestamptz not null default now()
);
create index admin_audit_logs_created_idx on public.admin_audit_logs (created_at desc);
create index admin_audit_logs_entity_idx on public.admin_audit_logs (entity_type, entity_id);

alter table public.admin_audit_logs enable row level security;
revoke all on public.admin_audit_logs from anon, authenticated, service_role;
grant select on public.admin_audit_logs to authenticated;
-- No UPDATE for anyone. DELETE is for retention and test clean-up with the service key.
grant select, delete on public.admin_audit_logs to service_role;
create policy "admin_audit_logs_select_admin" on public.admin_audit_logs for select to authenticated
  using ((select private.is_admin()));

create or replace function private.reject_audit_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Audit records cannot be changed.' using errcode = '42501';
end;
$$;
create trigger admin_audit_logs_immutable before update on public.admin_audit_logs
  for each row execute function private.reject_audit_update();

create or replace function private.audit(
  p_action text, p_entity_type text, p_entity_id uuid, p_label text,
  p_previous jsonb default null, p_new jsonb default null, p_context jsonb default null
) returns void language sql security definer set search_path = '' as $$
  insert into public.admin_audit_logs (admin_id, admin_name, action, entity_type, entity_id, entity_label, previous_state, new_state, context)
  values (auth.uid(), coalesce((select full_name from public.profiles where id = auth.uid()), ''),
          p_action, p_entity_type, p_entity_id, coalesce(p_label, ''), p_previous, p_new, jsonb_strip_nulls(p_context));
$$;

-- -----------------------------------------------------------------------------
-- Account restrictions. Kept apart from profiles because people with a booking
-- relationship can read each other's profile row.
-- -----------------------------------------------------------------------------
create table public.account_restrictions (
  user_id       uuid primary key references public.profiles (id) on delete cascade,
  reason        text not null check (char_length(reason) between 5 and 1000),
  restricted_by uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now()
);
alter table public.account_restrictions enable row level security;
revoke all on public.account_restrictions from anon, authenticated;
grant select on public.account_restrictions to authenticated;
grant all on public.account_restrictions to service_role;
create policy "account_restrictions_select_own_or_admin" on public.account_restrictions for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

create or replace function private.is_restricted()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.account_restrictions where user_id = (select auth.uid()));
$$;

-- A trigger rather than RLS policies: it also covers writes made inside
-- SECURITY DEFINER functions such as decide_booking(), which bypass RLS.
create or replace function private.block_restricted_account()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and private.is_restricted() then
    raise exception 'Your account is restricted, so this action is not available. Contact the platform team if you think this is a mistake.'
      using errcode = '42501';
  end if;
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['spaces', 'space_photos', 'space_women_features', 'space_availability',
    'space_unavailable_periods', 'bookings', 'organizations', 'organization_members', 'user_roles', 'favorites', 'profiles'] loop
    execute format('create trigger %I before insert or update or delete on public.%I for each statement execute function private.block_restricted_account()',
                   t || '_block_restricted', t);
  end loop;
end;
$$;

-- Realtime delivery of new notifications (RLS still applies to subscribers).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;
