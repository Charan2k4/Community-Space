-- =============================================================================
-- 1400 · Women-friendly / women-only verification (Checkpoint 6 and 7)
--
-- Two separate facts, never mixed:
--   space_women_features.women_friendly / women_only   what the PROVIDER declares
--   space_women_features.verification_status           'verified' only after an
--                                                      administrator's decision
-- The progress of a request (pending, changes requested, rejected...) lives in
-- verification_requests and is visible to the space's managers and admins only.
-- =============================================================================
create type public.verification_claim as enum ('women_friendly', 'women_only');
create type public.verification_request_status as enum (
  'draft', 'pending', 'under_review', 'changes_requested', 'verified', 'rejected', 'withdrawn'
);
create type public.verification_answer as enum ('yes', 'partly', 'no', 'not_applicable');

alter table public.space_women_features
  add column if not exists verified_at timestamptz,
  add column if not exists verified_until timestamptz;
comment on column public.space_women_features.verified_until is
  'Verification counts only until this time. Readers must treat an older value as expired.';

-- Configurable checklist ------------------------------------------------------
create table public.verification_checklist_items (
  key                  text primary key check (key ~ '^[a-z][a-z0-9_]{2,60}$'),
  title                text not null check (char_length(title) between 3 and 120),
  guidance             text not null default '' check (char_length(guidance) <= 600),
  -- null = asked for every claim
  claim                public.verification_claim,
  is_required          boolean not null default true,
  allow_not_applicable boolean not null default false,
  evidence_required    boolean not null default false,
  sort_order           integer not null default 100,
  is_active            boolean not null default true,
  updated_at           timestamptz not null default now()
);
create trigger verification_checklist_set_updated_at before update on public.verification_checklist_items
  for each row execute function private.set_updated_at();

insert into public.verification_checklist_items
  (key, title, guidance, claim, is_required, allow_not_applicable, evidence_required, sort_order) values
  ('washroom_availability', 'Washroom availability', 'Is there a washroom women can use during the booking? Say where it is and whether it is separate or shared.', null, true, false, true, 10),
  ('washroom_condition', 'Washroom condition', 'Is it clean, lockable, lit and supplied with water? Say how often it is cleaned.', null, true, false, false, 20),
  ('lighting', 'Lighting', 'Are the entrance, corridors, washroom route and parking area lit after dark?', null, true, false, false, 30),
  ('privacy', 'Privacy arrangements', 'Can activities take place without being overlooked or interrupted? Mention curtains, doors and who can walk in.', null, true, false, false, 40),
  ('security', 'Security arrangements', 'Describe guards, entry registers, cameras in common areas and emergency contacts.', null, true, false, false, 50),
  ('menstrual_hygiene', 'Menstrual hygiene facilities', 'Are there covered bins, disposal and, if possible, emergency supplies?', null, true, false, false, 60),
  ('childcare', 'Childcare or space for children', 'If women may bring children, describe the area and any supervision. Choose “Not applicable” if this is not offered.', null, true, true, false, 70),
  ('access_arrangements', 'Access arrangements', 'How do visitors reach and enter the space? Mention public transport, step-free access and opening arrangements.', null, true, false, false, 80),
  ('women_only_arrangements', 'Women-only arrangements', 'How is the space kept women-only during bookings, including staff and maintenance visits?', 'women_only', true, false, false, 90),
  ('usage_policies', 'Usage policies', 'Share rules on behaviour, visitors and how complaints are handled.', null, true, false, false, 100),
  ('additional_information', 'Additional information', 'Anything else the reviewer should know.', null, false, true, false, 110);

-- Requests --------------------------------------------------------------------
create table public.verification_requests (
  id                   uuid primary key default gen_random_uuid(),
  space_id             uuid not null references public.spaces (id) on delete cascade,
  claim                public.verification_claim not null,
  status               public.verification_request_status not null default 'draft',
  provider_note        text check (provider_note is null or char_length(provider_note) <= 2000),
  -- What the provider declared when submitting; a decision is refused if it has changed since.
  declared_snapshot    jsonb,
  created_by           uuid references public.profiles (id) on delete set null,
  submitted_at         timestamptz,
  decision_comments    text check (decision_comments is null or char_length(decision_comments) <= 2000),
  missing_requirements text[] not null default '{}',
  decided_at           timestamptz,
  reviewed_by          uuid references public.profiles (id) on delete set null,
  valid_until          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create unique index verification_requests_one_open_idx on public.verification_requests (space_id)
  where status in ('draft', 'pending', 'under_review', 'changes_requested');
create index verification_requests_status_idx on public.verification_requests (status, submitted_at);
create index verification_requests_space_idx on public.verification_requests (space_id, created_at desc);
create trigger verification_requests_set_updated_at before update on public.verification_requests
  for each row execute function private.set_updated_at();

create table public.verification_responses (
  request_id uuid not null references public.verification_requests (id) on delete cascade,
  item_key   text not null references public.verification_checklist_items (key) on update cascade,
  answer     public.verification_answer not null,
  details    text check (details is null or char_length(details) <= 1500),
  updated_at timestamptz not null default now(),
  primary key (request_id, item_key)
);

create table public.verification_evidence (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references public.verification_requests (id) on delete cascade,
  item_key     text references public.verification_checklist_items (key) on update cascade,
  storage_path text not null unique check (char_length(storage_path) <= 300),
  file_name    text not null check (char_length(file_name) between 1 and 200),
  mime_type    text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes   integer not null check (size_bytes between 1 and 5242880),
  uploaded_by  uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index verification_evidence_request_idx on public.verification_evidence (request_id);

create table public.verification_events (
  id         bigint generated always as identity primary key,
  request_id uuid not null references public.verification_requests (id) on delete cascade,
  status     public.verification_request_status not null,
  comments   text,
  by_admin   boolean not null default false,
  created_at timestamptz not null default now()
);
create index verification_events_request_idx on public.verification_events (request_id, created_at);

create or replace function private.can_view_verification(p_request uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.verification_requests r where r.id = p_request
                    and (private.can_manage_space(r.space_id) or (private.is_admin() and r.status <> 'draft')));
$$;
create or replace function private.can_edit_verification(p_request uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.verification_requests r where r.id = p_request
                    and r.status in ('draft', 'changes_requested')
                    and private.can_manage_space(r.space_id)) and not private.is_restricted();
$$;
-- Evidence files live at {space_id}/{request_id}/{uuid}.{ext}
create or replace function private.evidence_path_matches(p_path text, p_request uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.verification_requests r where r.id = p_request
                    and split_part(p_path, '/', 1) = r.space_id::text
                    and split_part(p_path, '/', 2) = r.id::text
                    and split_part(p_path, '/', 3) <> '');
$$;

alter table public.verification_checklist_items enable row level security;
alter table public.verification_requests enable row level security;
alter table public.verification_responses enable row level security;
alter table public.verification_evidence enable row level security;
alter table public.verification_events enable row level security;
revoke all on public.verification_checklist_items, public.verification_requests, public.verification_responses,
  public.verification_evidence, public.verification_events from anon, authenticated;
grant all on public.verification_checklist_items, public.verification_requests, public.verification_responses,
  public.verification_evidence, public.verification_events to service_role;

grant select on public.verification_checklist_items to authenticated;
grant insert (key, title, guidance, claim, is_required, allow_not_applicable, evidence_required, sort_order, is_active)
  on public.verification_checklist_items to authenticated;
grant update (title, guidance, claim, is_required, allow_not_applicable, evidence_required, sort_order, is_active)
  on public.verification_checklist_items to authenticated;
create policy "verification_checklist_select" on public.verification_checklist_items for select to authenticated using (true);
create policy "verification_checklist_insert_admin" on public.verification_checklist_items for insert to authenticated
  with check ((select private.is_admin()));
create policy "verification_checklist_update_admin" on public.verification_checklist_items for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- reviewed_by and created_by are not granted: providers see the decision, not the reviewer's account.
grant select (id, space_id, claim, status, provider_note, declared_snapshot, submitted_at, decision_comments,
              missing_requirements, decided_at, valid_until, created_at, updated_at)
  on public.verification_requests to authenticated;
create policy "verification_requests_select" on public.verification_requests for select to authenticated
  using (private.can_manage_space(space_id) or (status <> 'draft' and (select private.is_admin())));

grant select on public.verification_responses, public.verification_events to authenticated;
create policy "verification_responses_select" on public.verification_responses for select to authenticated
  using (private.can_view_verification(request_id));
create policy "verification_events_select" on public.verification_events for select to authenticated
  using (private.can_view_verification(request_id));

grant select, delete on public.verification_evidence to authenticated;
grant insert (request_id, item_key, storage_path, file_name, mime_type, size_bytes) on public.verification_evidence to authenticated;
create policy "verification_evidence_select" on public.verification_evidence for select to authenticated
  using (private.can_view_verification(request_id));
create policy "verification_evidence_insert" on public.verification_evidence for insert to authenticated
  with check (private.can_edit_verification(request_id) and private.evidence_path_matches(storage_path, request_id));
create policy "verification_evidence_delete" on public.verification_evidence for delete to authenticated
  using (private.can_edit_verification(request_id));

create or replace function private.guard_verification_evidence()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.verification_requests where id = new.request_id for update;
  if (select count(*) from public.verification_evidence where request_id = new.request_id) >= 15 then
    raise exception 'A request can have at most 15 evidence files.' using errcode = 'P0001';
  end if;
  new.uploaded_by := coalesce(auth.uid(), new.uploaded_by);
  return new;
end;
$$;
create trigger verification_evidence_guard before insert on public.verification_evidence
  for each row execute function private.guard_verification_evidence();

-- Private bucket: no public URLs. Files are opened with short-lived signed URLs,
-- which Storage only issues to people who pass the SELECT policy.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verification-evidence', 'verification-evidence', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "verification_evidence_objects_select" on storage.objects for select to authenticated
  using (bucket_id = 'verification-evidence'
         and private.can_view_verification(private.try_uuid((storage.foldername(name))[2])));
create policy "verification_evidence_objects_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'verification-evidence'
         and private.can_edit_verification(private.try_uuid((storage.foldername(name))[2]))
         and private.evidence_path_matches(name, private.try_uuid((storage.foldername(name))[2])));
create policy "verification_evidence_objects_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'verification-evidence'
         and private.can_edit_verification(private.try_uuid((storage.foldername(name))[2])));

-- Declared features: a provider's change ends the verification that covered them.
-- (Now also applies to administrators editing their own listings.)
create or replace function private.guard_women_features()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.privacy_features := coalesce(array(select distinct unnest(new.privacy_features) order by 1), '{}');
  new.security_features := coalesce(array(select distinct unnest(new.security_features) order by 1), '{}');
  if new.women_only then new.women_friendly := true; end if;

  if auth.uid() is not null and not private.trusted_write() then
    if tg_op = 'INSERT' then
      new.verification_status := 'self_reported';
      new.verified_at := null;
      new.verified_until := null;
    else
      new.space_id := old.space_id;
      new.verification_status := old.verification_status;
      new.verified_at := old.verified_at;
      new.verified_until := old.verified_until;
      if (new.women_friendly, new.women_only, new.women_led_provider, new.washroom_available,
          new.childcare_available, new.menstrual_hygiene_available,
          array(select unnest(new.privacy_features) order by 1), array(select unnest(new.security_features) order by 1))
         is distinct from
         (old.women_friendly, old.women_only, old.women_led_provider, old.washroom_available,
          old.childcare_available, old.menstrual_hygiene_available,
          array(select unnest(old.privacy_features) order by 1), array(select unnest(old.security_features) order by 1))
      then
        new.verification_status := 'self_reported';
        new.verified_at := null;
        new.verified_until := null;
      end if;
    end if;
  end if;
  return new;
end;
$$;

create or replace function private.declared_women_features(p_space uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'women_friendly', women_friendly, 'women_only', women_only, 'women_led_provider', women_led_provider,
    'washroom_available', washroom_available, 'childcare_available', childcare_available,
    'menstrual_hygiene_available', menstrual_hygiene_available,
    'privacy_features', to_jsonb(array(select unnest(privacy_features)::text order by 1)),
    'security_features', to_jsonb(array(select unnest(security_features)::text order by 1)))
    from public.space_women_features where space_id = p_space;
$$;

-- Provider actions ------------------------------------------------------------
create or replace function private.assert_not_restricted()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if private.is_restricted() then
    raise exception 'Your account is restricted, so this action is not available. Contact the platform team if you think this is a mistake.'
      using errcode = '42501';
  end if;
end;
$$;

create or replace function public.start_verification_request(p_space_id uuid, p_claim public.verification_claim)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid; v_status public.listing_status; v_features public.space_women_features;
begin
  if auth.uid() is null or not private.can_manage_space(p_space_id) then
    raise exception 'Listing not found, or you are not allowed to manage it.' using errcode = '42501';
  end if;
  perform private.assert_not_restricted();
  select listing_status into v_status from public.spaces where id = p_space_id for update;
  if v_status = 'archived' then raise exception 'Archived listings cannot be verified.' using errcode = 'P0001'; end if;

  select id into v_id from public.verification_requests
   where space_id = p_space_id and status in ('draft', 'pending', 'under_review', 'changes_requested');
  if v_id is not null then
    update public.verification_requests set claim = p_claim where id = v_id and status = 'draft';
    return v_id;
  end if;

  select * into v_features from public.space_women_features where space_id = p_space_id;
  if (p_claim = 'women_friendly' and not coalesce(v_features.women_friendly, false))
     or (p_claim = 'women_only' and not coalesce(v_features.women_only, false)) then
    raise exception 'First declare this on the listing itself, then ask for it to be verified.' using errcode = 'P0001';
  end if;
  insert into public.verification_requests (space_id, claim, created_by) values (p_space_id, p_claim, auth.uid()) returning id into v_id;
  insert into public.verification_events (request_id, status) values (v_id, 'draft');
  return v_id;
end;
$$;

-- p_answers: [{"item_key": "...", "answer": "yes", "details": "..."}]
create or replace function public.save_verification_answers(p_request_id uuid, p_answers jsonb, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_edit_verification(p_request_id) then
    raise exception 'This verification request cannot be edited now.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_answers) is distinct from 'array' then
    raise exception 'The answers could not be read.' using errcode = 'P0001';
  end if;
  update public.verification_requests set provider_note = nullif(trim(coalesce(p_note, '')), '') where id = p_request_id;
  delete from public.verification_responses where request_id = p_request_id;
  insert into public.verification_responses (request_id, item_key, answer, details)
  select p_request_id, i.key, (a ->> 'answer')::public.verification_answer, nullif(trim(coalesce(a ->> 'details', '')), '')
    from jsonb_array_elements(p_answers) a
    join public.verification_checklist_items i on i.key = a ->> 'item_key'
   where coalesce(a ->> 'answer', '') <> ''
     and (a ->> 'answer' <> 'not_applicable' or i.allow_not_applicable);
end;
$$;

create or replace function public.submit_verification_request(p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_req public.verification_requests; v_space public.spaces; v_missing text; v_declared jsonb;
begin
  select * into v_req from public.verification_requests where id = p_request_id for update;
  if auth.uid() is null or not found or not private.can_edit_verification(p_request_id) then
    raise exception 'This verification request cannot be submitted now.' using errcode = '42501';
  end if;
  select * into v_space from public.spaces where id = v_req.space_id;
  v_declared := private.declared_women_features(v_req.space_id);
  if not coalesce((v_declared ->> v_req.claim::text)::boolean, false) then
    raise exception 'The listing no longer declares this feature. Update the listing first.' using errcode = 'P0001';
  end if;

  select string_agg(i.title, ', ' order by i.sort_order) into v_missing
    from public.verification_checklist_items i
   where i.is_active and i.is_required and (i.claim is null or i.claim = v_req.claim)
     and not exists (select 1 from public.verification_responses r where r.request_id = p_request_id and r.item_key = i.key);
  if v_missing is not null then
    raise exception 'Answer these checklist items first: %.', v_missing using errcode = 'P0001';
  end if;
  select string_agg(i.title, ', ' order by i.sort_order) into v_missing
    from public.verification_checklist_items i
   where i.is_active and i.evidence_required and (i.claim is null or i.claim = v_req.claim)
     and not exists (select 1 from public.verification_evidence e where e.request_id = p_request_id and e.item_key = i.key);
  if v_missing is not null then
    raise exception 'Add supporting evidence for: %.', v_missing using errcode = 'P0001';
  end if;

  update public.verification_requests
     set status = 'pending', submitted_at = now(), declared_snapshot = v_declared, decided_at = null
   where id = p_request_id;
  insert into public.verification_events (request_id, status) values (p_request_id, 'pending');
  perform private.notify(private.admin_ids(), 'verification_submitted', 'Verification to review',
    format('%s asked for %s verification.', v_space.space_name, replace(v_req.claim::text, '_', '-')), 'verification', p_request_id, 'admin');
end;
$$;

create or replace function public.withdraw_verification_request(p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_req public.verification_requests;
begin
  select * into v_req from public.verification_requests where id = p_request_id for update;
  if auth.uid() is null or not found or not private.can_manage_space(v_req.space_id) then
    raise exception 'Verification request not found.' using errcode = '42501';
  end if;
  perform private.assert_not_restricted();
  if v_req.status not in ('draft', 'pending', 'changes_requested') then
    raise exception 'This request can no longer be withdrawn.' using errcode = 'P0001';
  end if;
  update public.verification_requests set status = 'withdrawn' where id = p_request_id;
  insert into public.verification_events (request_id, status) values (p_request_id, 'withdrawn');
end;
$$;

-- Administrator actions ---------------------------------------------------------
create or replace function public.start_verification_review(p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin(); v_req public.verification_requests; v_name text;
begin
  select * into v_req from public.verification_requests where id = p_request_id for update;
  if not found or v_req.status <> 'pending' then
    raise exception 'Only a pending request can be taken into review.' using errcode = 'P0001';
  end if;
  select space_name into v_name from public.spaces where id = v_req.space_id;
  update public.verification_requests set status = 'under_review', reviewed_by = v_admin where id = p_request_id;
  insert into public.verification_events (request_id, status, by_admin) values (p_request_id, 'under_review', true);
  perform private.audit('verification.review_started', 'verification', p_request_id, v_name,
    jsonb_build_object('status', v_req.status), jsonb_build_object('status', 'under_review'));
  perform private.notify(private.space_manager_ids(v_req.space_id), 'verification_under_review', 'Verification under review',
    format('A reviewer has started on %s.', v_name), 'verification', p_request_id, 'manager');
end;
$$;

create or replace function public.decide_verification_request(
  p_request_id uuid, p_decision public.verification_request_status, p_comments text default null,
  p_missing text[] default '{}', p_valid_months integer default 12
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_req public.verification_requests; v_name text; v_until timestamptz;
  v_comments text := nullif(trim(coalesce(p_comments, '')), '');
begin
  if p_decision is null or p_decision not in ('verified', 'changes_requested', 'rejected') then
    raise exception 'Unknown decision.' using errcode = 'P0001';
  end if;
  if p_decision <> 'verified' and v_comments is null then
    raise exception 'Tell the provider the reason for this decision.' using errcode = 'P0001';
  end if;
  if coalesce(p_valid_months, 0) not between 1 and 36 then
    raise exception 'Verification can last between 1 and 36 months.' using errcode = 'P0001';
  end if;
  select * into v_req from public.verification_requests where id = p_request_id for update;
  if not found then raise exception 'Verification request not found.' using errcode = 'P0002'; end if;
  if v_req.status not in ('pending', 'under_review') then
    raise exception 'This request has already been decided or withdrawn.' using errcode = 'P0001';
  end if;
  if private.can_manage_space(v_req.space_id) then
    raise exception 'You manage this space, so another administrator has to review it.' using errcode = '42501';
  end if;
  select space_name into v_name from public.spaces where id = v_req.space_id;
  -- Serialise with a provider editing the declared features at this moment.
  perform 1 from public.space_women_features where space_id = v_req.space_id for update;
  if p_decision = 'verified' and private.declared_women_features(v_req.space_id) is distinct from v_req.declared_snapshot then
    raise exception 'The provider changed the declared features after submitting. Request changes so they can submit again.' using errcode = 'P0001';
  end if;

  if p_decision = 'verified' then v_until := now() + make_interval(months => p_valid_months); end if;
  update public.verification_requests
     set status = p_decision, decision_comments = v_comments, missing_requirements = coalesce(p_missing, '{}'),
         decided_at = now(), reviewed_by = v_admin, valid_until = v_until
   where id = p_request_id;
  insert into public.verification_events (request_id, status, comments, by_admin) values (p_request_id, p_decision, v_comments, true);

  if p_decision in ('verified', 'rejected') then
    perform set_config('app.trusted_write', 'on', true);
    update public.space_women_features
       set verification_status = case when p_decision = 'verified' then 'verified' else 'self_reported' end::public.women_verification_status,
           verified_at = case when p_decision = 'verified' then now() end,
           verified_until = v_until
     where space_id = v_req.space_id;
    perform set_config('app.trusted_write', 'off', true);
  end if;

  perform private.audit('verification.' || case p_decision when 'verified' then 'approved' else p_decision::text end,
    'verification', p_request_id, v_name, jsonb_build_object('status', v_req.status),
    jsonb_build_object('status', p_decision, 'valid_until', v_until),
    jsonb_build_object('claim', v_req.claim, 'comments', v_comments, 'missing', p_missing));
  perform private.notify(private.space_manager_ids(v_req.space_id),
    case p_decision when 'verified' then 'verification_approved' when 'rejected' then 'verification_rejected'
                    else 'verification_changes_requested' end::public.notification_type,
    case p_decision when 'verified' then 'Verification approved' when 'rejected' then 'Verification not approved'
                    else 'Verification needs changes' end,
    case p_decision when 'verified' then format('%s now shows the Platform Verified badge.', v_name)
                    else format('%s: %s', v_name, v_comments) end,
    'verification', p_request_id, 'manager');
end;
$$;

create or replace function public.revoke_verification(p_space_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin(); v_name text; v_row public.space_women_features;
begin
  if char_length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Give a reason for removing the verification.' using errcode = 'P0001';
  end if;
  select * into v_row from public.space_women_features where space_id = p_space_id for update;
  if not found or v_row.verification_status <> 'verified' then
    raise exception 'This space is not verified.' using errcode = 'P0001';
  end if;
  select space_name into v_name from public.spaces where id = p_space_id;
  perform set_config('app.trusted_write', 'on', true);
  update public.space_women_features set verification_status = 'self_reported', verified_at = null, verified_until = null where space_id = p_space_id;
  perform set_config('app.trusted_write', 'off', true);
  perform private.audit('verification.revoked', 'space', p_space_id, v_name,
    jsonb_build_object('status', 'verified', 'valid_until', v_row.verified_until), jsonb_build_object('status', 'self_reported'),
    jsonb_build_object('reason', trim(p_reason)));
  perform private.notify(private.space_manager_ids(p_space_id), 'verification_rejected', 'Verification removed',
    format('%s no longer shows the Platform Verified badge. Reason: %s', v_name, trim(p_reason)), 'space', p_space_id, 'manager');
end;
$$;

create or replace function private.audit_checklist_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    perform private.audit('checklist.' || case tg_op when 'INSERT' then 'added' else 'modified' end, 'checklist', null, new.title,
      case when tg_op = 'UPDATE' then to_jsonb(old) - 'updated_at' end, to_jsonb(new) - 'updated_at');
  end if;
  return null;
end;
$$;
create trigger verification_checklist_audit after insert or update on public.verification_checklist_items
  for each row execute function private.audit_checklist_change();
