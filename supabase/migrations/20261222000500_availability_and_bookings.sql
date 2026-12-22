-- =============================================================================
-- 0500 · Availability, blocked periods and bookings (the booking engine)
--
-- Time model
--   Dates and times are stored as wall-clock values (date + time without time
--   zone) in the space's own IANA time zone (spaces.timezone, default
--   Asia/Kolkata). "Now" for a space is `now() at time zone spaces.timezone`.
--   Each row also stores a generated `slot tsrange` so overlap rules can be
--   expressed with PostgreSQL range operators and GiST exclusion constraints.
--
-- Conflict prevention (database is the final authority)
--   1. bookings_no_overlapping_accepted: an EXCLUSION CONSTRAINT makes it
--      impossible for two ACCEPTED bookings of the same space to overlap, even
--      if two owners click "Accept" at the same instant.
--   2. decide_booking() locks the booking row and the space row (FOR UPDATE),
--      re-validates availability, blocked periods and overlaps, and returns a
--      clear error message. The constraint is the backstop if anything slips.
--   3. Pending requests do NOT reserve time. Rejected / cancelled bookings are
--      outside the constraint's WHERE clause, so they release the slot.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Availability slots
-- -----------------------------------------------------------------------------
create table public.space_availability (
  id             uuid primary key default gen_random_uuid(),
  space_id       uuid not null references public.spaces (id) on delete cascade,
  available_date date not null,
  start_time     time not null,
  end_time       time not null,  -- '24:00' means end of day
  is_available   boolean not null default true,
  slot           tsrange generated always as (
                   tsrange(available_date + start_time, available_date + end_time, '[)')
                 ) stored,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint space_availability_valid_range check (end_time > start_time),
  constraint space_availability_no_overlap
    exclude using gist (space_id with =, slot with &&)
);

create index space_availability_space_date_idx
  on public.space_availability (space_id, available_date);

create trigger space_availability_set_updated_at
  before update on public.space_availability
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Blocked (unavailable) periods. NULL start/end = the whole day.
-- -----------------------------------------------------------------------------
create table public.space_unavailable_periods (
  id               uuid primary key default gen_random_uuid(),
  space_id         uuid not null references public.spaces (id) on delete cascade,
  unavailable_date date not null,
  start_time       time,
  end_time         time,
  reason           text check (reason is null or char_length(reason) <= 300),
  slot             tsrange generated always as (
                     tsrange(
                       unavailable_date + coalesce(start_time, time '00:00'),
                       unavailable_date + coalesce(end_time, time '24:00'),
                       '[)'
                     )
                   ) stored,
  created_at       timestamptz not null default now(),
  constraint unavailable_times_paired check ((start_time is null) = (end_time is null)),
  constraint unavailable_valid_range check (start_time is null or end_time > start_time)
);

create index space_unavailable_space_date_idx
  on public.space_unavailable_periods (space_id, unavailable_date);
create index space_unavailable_slot_idx
  on public.space_unavailable_periods using gist (space_id, slot);

-- -----------------------------------------------------------------------------
-- Bookings
-- -----------------------------------------------------------------------------
create table public.bookings (
  id                   uuid primary key default gen_random_uuid(),
  -- RESTRICT: a space with booking history can only be archived, never deleted.
  space_id             uuid not null references public.spaces (id) on delete restrict,
  -- SET NULL: history is kept for the provider if a requester deletes their account.
  requester_id         uuid references public.profiles (id) on delete set null,
  organization_id      uuid references public.organizations (id) on delete set null,
  booking_date         date not null,
  start_time           time not null,
  end_time             time not null,
  purpose              public.space_purpose not null,
  activity_description text not null check (char_length(activity_description) between 10 and 2000),
  expected_attendees   integer not null check (expected_attendees between 1 and 100000),
  resources_required   text[] not null default '{}' check (cardinality(resources_required) <= 30),
  additional_note      text check (additional_note is null or char_length(additional_note) <= 1000),
  status               public.booking_status not null default 'pending',
  owner_response       text check (owner_response is null or char_length(owner_response) <= 1000),
  decision_at          timestamptz,
  decided_by           uuid references public.profiles (id) on delete set null,
  cancelled_at         timestamptz,
  cancelled_by         uuid references public.profiles (id) on delete set null,
  cancellation_reason  text check (cancellation_reason is null or char_length(cancellation_reason) <= 500),
  slot                 tsrange generated always as (
                         tsrange(booking_date + start_time, booking_date + end_time, '[)')
                       ) stored,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  constraint bookings_valid_range check (end_time > start_time),
  constraint bookings_min_duration check (end_time - start_time >= interval '15 minutes'),
  -- THE double-booking guard: accepted bookings of one space can never overlap.
  constraint bookings_no_overlapping_accepted
    exclude using gist (space_id with =, slot with &&) where (status = 'accepted'),
  -- A person cannot spam several pending requests for the same space and time.
  constraint bookings_no_duplicate_pending
    exclude using gist (space_id with =, requester_id with =, slot with &&) where (status = 'pending')
);

create index bookings_space_status_idx on public.bookings (space_id, status, booking_date);
create index bookings_requester_idx on public.bookings (requester_id, created_at desc);
create index bookings_organization_idx on public.bookings (organization_id);

create trigger bookings_set_updated_at
  before update on public.bookings
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Availability helpers
-- -----------------------------------------------------------------------------
create or replace function private.space_local_now(p_space uuid)
returns timestamp
language sql
stable
security definer
set search_path = ''
as $$
  select now() at time zone s.timezone from public.spaces s where s.id = p_space;
$$;

-- True when the whole requested range is covered by (possibly adjacent)
-- open availability slots. Slots never overlap, so summing the overlap
-- lengths is an exact coverage test.
create or replace function private.slot_within_availability(p_space uuid, p_slot tsrange)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(upper(a.slot * p_slot) - lower(a.slot * p_slot)), interval '0')
         = (upper(p_slot) - lower(p_slot))
    from public.space_availability a
   where a.space_id = p_space
     and a.is_available
     and a.slot && p_slot;
$$;

create or replace function private.slot_is_blocked(p_space uuid, p_slot tsrange)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.space_unavailable_periods u
     where u.space_id = p_space and u.slot && p_slot
  );
$$;

create or replace function private.slot_has_accepted_booking(
  p_space uuid,
  p_slot tsrange,
  p_exclude_booking uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bookings b
     where b.space_id = p_space
       and b.status = 'accepted'
       and b.slot && p_slot
       and (p_exclude_booking is null or b.id <> p_exclude_booking)
  );
$$;

-- -----------------------------------------------------------------------------
-- Availability triggers: keep availability consistent with accepted bookings
-- -----------------------------------------------------------------------------
create or replace function private.guard_availability_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
begin
  select (now() at time zone s.timezone)::date into v_today
    from public.spaces s where s.id = new.space_id;

  if tg_op = 'UPDATE' and new.space_id <> old.space_id then
    raise exception 'An availability slot cannot be moved to another space.' using errcode = 'P0001';
  end if;
  -- Friendly message before the generated tsrange column would fail.
  if new.end_time <= new.start_time then
    raise exception 'The end time must be after the start time.' using errcode = 'P0001';
  end if;

  if new.available_date < v_today then
    raise exception 'Availability cannot be added for past dates.' using errcode = 'P0001';
  end if;
  if new.available_date > v_today + 365 then
    raise exception 'Availability can be planned up to 12 months ahead.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger space_availability_guard_write
  before insert or update on public.space_availability
  for each row execute function private.guard_availability_write();

-- After a slot is changed or removed, every upcoming accepted booking that it
-- covered must still be fully covered by the remaining open slots.
create or replace function private.protect_accepted_bookings_on_availability()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.bookings b
     where b.space_id = old.space_id
       and b.status = 'accepted'
       and b.slot && old.slot
       and lower(b.slot) > private.space_local_now(old.space_id)
       and not private.slot_within_availability(b.space_id, b.slot)
  ) then
    raise exception 'This availability slot covers an accepted booking. Cancel that booking before changing or removing the slot.'
      using errcode = 'P0001';
  end if;
  return null;
end;
$$;

create trigger space_availability_protect_bookings
  after update or delete on public.space_availability
  for each row execute function private.protect_accepted_bookings_on_availability();

create or replace function private.guard_unavailable_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
begin
  select (now() at time zone s.timezone)::date into v_today
    from public.spaces s where s.id = new.space_id;

  if tg_op = 'UPDATE' and new.space_id <> old.space_id then
    raise exception 'A blocked period cannot be moved to another space.' using errcode = 'P0001';
  end if;
  if (new.start_time is null) <> (new.end_time is null) then
    raise exception 'Give both a start and an end time, or neither to block the whole day.' using errcode = 'P0001';
  end if;
  if new.start_time is not null and new.end_time <= new.start_time then
    raise exception 'The end time must be after the start time.' using errcode = 'P0001';
  end if;
  if new.unavailable_date < v_today then
    raise exception 'Past dates cannot be blocked.' using errcode = 'P0001';
  end if;
  if new.unavailable_date > v_today + 365 then
    raise exception 'Dates can be blocked up to 12 months ahead.' using errcode = 'P0001';
  end if;
  -- Blocking must not silently override an accepted booking.
  if exists (
    select 1 from public.bookings b
     where b.space_id = new.space_id
       and b.status = 'accepted'
       and b.slot && tsrange(
             new.unavailable_date + coalesce(new.start_time, time '00:00'),
             new.unavailable_date + coalesce(new.end_time, time '24:00'),
             '[)')
  ) then
    raise exception 'This period overlaps an accepted booking. Cancel that booking first if the space is no longer available.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger space_unavailable_guard_write
  before insert or update on public.space_unavailable_periods
  for each row execute function private.guard_unavailable_write();

-- -----------------------------------------------------------------------------
-- Booking triggers
-- -----------------------------------------------------------------------------
-- Every new request is validated here, whichever path inserted it.
create or replace function private.validate_booking_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_space public.spaces;
  v_slot tsrange;
  v_local_now timestamp;
begin
  -- Friendly message before the generated tsrange column would fail.
  if new.end_time <= new.start_time then
    raise exception 'The end time must be after the start time.' using errcode = 'P0001';
  end if;
  if new.end_time - new.start_time < interval '15 minutes' then
    raise exception 'A booking must be at least 15 minutes long.' using errcode = 'P0001';
  end if;

  select * into v_space from public.spaces where id = new.space_id;
  if not found then
    raise exception 'This space does not exist.' using errcode = 'P0001';
  end if;
  if v_space.listing_status <> 'published' then
    raise exception 'This space is not accepting booking requests at the moment.' using errcode = 'P0001';
  end if;
  if auth.uid() is not null and private.can_manage_space(new.space_id) then
    raise exception 'You manage this space, so you cannot send a booking request for it.' using errcode = 'P0001';
  end if;
  if new.organization_id is not null and auth.uid() is not null
     and not private.is_org_member(new.organization_id) then
    raise exception 'You can only request on behalf of an organization you belong to.' using errcode = '42501';
  end if;

  -- Server-controlled fields
  new.status := 'pending';
  new.owner_response := null;
  new.decision_at := null;
  new.decided_by := null;
  new.cancelled_at := null;
  new.cancelled_by := null;
  new.cancellation_reason := null;
  new.activity_description := trim(new.activity_description);
  new.additional_note := nullif(trim(coalesce(new.additional_note, '')), '');
  new.resources_required := coalesce(array(
    select distinct trim(r) from unnest(new.resources_required) as r where trim(r) <> ''
  ), '{}');

  v_slot := tsrange(new.booking_date + new.start_time, new.booking_date + new.end_time, '[)');
  v_local_now := now() at time zone v_space.timezone;

  if lower(v_slot) <= v_local_now then
    raise exception 'Booking requests must be for a future date and time.' using errcode = 'P0001';
  end if;
  if new.booking_date > v_local_now::date + 365 then
    raise exception 'Booking requests can be made up to 12 months ahead.' using errcode = 'P0001';
  end if;
  if new.expected_attendees > v_space.capacity then
    raise exception 'This space holds up to % people. Reduce the expected attendees.', v_space.capacity
      using errcode = 'P0001';
  end if;
  if exists (
    select 1 from unnest(new.resources_required) r where not (r = any (v_space.resources))
  ) then
    raise exception 'Some requested resources are not offered by this space.' using errcode = 'P0001';
  end if;
  if not private.slot_within_availability(new.space_id, v_slot) then
    raise exception 'The requested time is outside the hours this space is available.' using errcode = 'P0001';
  end if;
  if private.slot_is_blocked(new.space_id, v_slot) then
    raise exception 'The requested time overlaps a period the provider has marked as unavailable.'
      using errcode = 'P0001';
  end if;
  if private.slot_has_accepted_booking(new.space_id, v_slot) then
    raise exception 'The requested time is already booked. Please choose another time.' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger bookings_validate_insert
  before insert on public.bookings
  for each row execute function private.validate_booking_insert();

-- Request details are immutable; only legal status transitions are allowed.
create or replace function private.guard_booking_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.space_id, new.booking_date, new.start_time, new.end_time, new.purpose,
      new.activity_description, new.expected_attendees, new.resources_required,
      new.additional_note, new.created_at)
     is distinct from
     (old.space_id, old.booking_date, old.start_time, old.end_time, old.purpose,
      old.activity_description, old.expected_attendees, old.resources_required,
      old.additional_note, old.created_at)
  then
    raise exception 'Booking request details cannot be changed after submission.' using errcode = 'P0001';
  end if;
  -- requester / organization may only become NULL (account or organization deleted).
  if new.requester_id is distinct from old.requester_id and new.requester_id is not null then
    raise exception 'The requester of a booking cannot be changed.' using errcode = 'P0001';
  end if;
  if new.organization_id is distinct from old.organization_id and new.organization_id is not null then
    raise exception 'The organization of a booking cannot be changed.' using errcode = 'P0001';
  end if;

  if new.status is distinct from old.status then
    if not (
      (old.status = 'pending' and new.status in ('accepted', 'rejected', 'cancelled'))
      or (old.status = 'accepted' and new.status = 'cancelled')
    ) then
      raise exception 'A % booking cannot be changed to %.', old.status, new.status using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger bookings_guard_update
  before update on public.bookings
  for each row execute function private.guard_booking_update();

-- -----------------------------------------------------------------------------
-- RPC: owner / manager decision (accept or reject)
-- -----------------------------------------------------------------------------
create or replace function public.decide_booking(
  p_booking_id uuid,
  p_decision public.booking_status,
  p_response text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_booking public.bookings;
  v_space public.spaces;
begin
  -- 1. Authenticate
  if v_uid is null then
    raise exception 'You must be signed in.' using errcode = '42501';
  end if;
  if p_decision not in ('accepted', 'rejected') then
    raise exception 'A decision must be either accepted or rejected.' using errcode = 'P0001';
  end if;
  if p_response is not null and char_length(p_response) > 1000 then
    raise exception 'The response must be 1000 characters or fewer.' using errcode = 'P0001';
  end if;

  -- 2 + 3. Lock the request, then authorize (same message either way so the
  -- existence of other people's bookings is not revealed).
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found or not private.can_manage_space(v_booking.space_id) then
    raise exception 'Booking request not found, or you are not allowed to manage it.' using errcode = '42501';
  end if;

  -- Lock the space row: decisions for the same space are serialized, so two
  -- simultaneous "Accept" clicks are processed one after the other.
  select * into v_space from public.spaces where id = v_booking.space_id for update;

  -- 4. Still pending?
  if v_booking.status <> 'pending' then
    raise exception 'This request has already been %.', v_booking.status using errcode = 'P0001';
  end if;

  if p_decision = 'accepted' then
    -- 5. Listing must be live
    if v_space.listing_status <> 'published' then
      raise exception 'Publish the listing before accepting booking requests.' using errcode = 'P0001';
    end if;
    if lower(v_booking.slot) <= now() at time zone v_space.timezone then
      raise exception 'This request is for a time that has already passed.' using errcode = 'P0001';
    end if;
    -- 8. Capacity (may have been reduced since the request was made)
    if v_booking.expected_attendees > v_space.capacity then
      raise exception 'The expected attendees exceed the space''s current capacity of %.', v_space.capacity
        using errcode = 'P0001';
    end if;
    -- 5. Availability
    if not private.slot_within_availability(v_space.id, v_booking.slot) then
      raise exception 'The requested time is no longer within the space''s available hours.' using errcode = 'P0001';
    end if;
    -- 6. Blocked periods
    if private.slot_is_blocked(v_space.id, v_booking.slot) then
      raise exception 'The requested time overlaps a period marked as unavailable.' using errcode = 'P0001';
    end if;
    -- 7. Overlapping accepted bookings
    if private.slot_has_accepted_booking(v_space.id, v_booking.slot, v_booking.id) then
      raise exception 'This time slot has already been booked by another accepted request.' using errcode = 'P0001';
    end if;
  end if;

  -- 9 + 10. Record the decision
  update public.bookings
     set status = p_decision,
         owner_response = nullif(trim(coalesce(p_response, '')), ''),
         decision_at = now(),
         decided_by = v_uid
   where id = p_booking_id
  returning * into v_booking;

  return v_booking;
exception
  when exclusion_violation then
    raise exception 'This time slot has already been booked by another accepted request.' using errcode = 'P0001';
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: cancellation
--   Requester: may cancel their own pending or accepted booking before it starts.
--   Space manager: may cancel an accepted booking before it starts, with a
--   reason (pending requests are declined with decide_booking instead).
-- -----------------------------------------------------------------------------
create or replace function public.cancel_booking(
  p_booking_id uuid,
  p_reason text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_booking public.bookings;
  v_is_requester boolean;
  v_is_manager boolean;
begin
  if v_uid is null then
    raise exception 'You must be signed in.' using errcode = '42501';
  end if;
  if p_reason is not null and char_length(p_reason) > 500 then
    raise exception 'The reason must be 500 characters or fewer.' using errcode = 'P0001';
  end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found, or you are not allowed to cancel it.' using errcode = '42501';
  end if;

  v_is_requester := v_booking.requester_id = v_uid;
  v_is_manager := private.can_manage_space(v_booking.space_id);
  if not (v_is_requester or v_is_manager) then
    raise exception 'Booking not found, or you are not allowed to cancel it.' using errcode = '42501';
  end if;

  if v_booking.status not in ('pending', 'accepted') then
    raise exception 'Only pending or accepted bookings can be cancelled.' using errcode = 'P0001';
  end if;
  if lower(v_booking.slot) <= private.space_local_now(v_booking.space_id) then
    raise exception 'This booking has already started or finished, so it can no longer be cancelled.'
      using errcode = 'P0001';
  end if;
  if not v_is_requester then
    if v_booking.status = 'pending' then
      raise exception 'Use "Reject" to decline a pending request.' using errcode = 'P0001';
    end if;
    if nullif(trim(coalesce(p_reason, '')), '') is null then
      raise exception 'Please give the requester a reason for cancelling an accepted booking.' using errcode = 'P0001';
    end if;
  end if;

  update public.bookings
     set status = 'cancelled',
         cancelled_at = now(),
         cancelled_by = v_uid,
         cancellation_reason = nullif(trim(coalesce(p_reason, '')), '')
   where id = p_booking_id
  returning * into v_booking;

  return v_booking;
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: public schedule of a space (no personal data)
--   kind = 'available' | 'blocked' | 'booked'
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
    order by 2, 3;
end;
$$;
