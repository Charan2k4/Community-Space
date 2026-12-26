-- =============================================================================
-- 1500 · Reports / complaints and enquiries (Checkpoint 6 and 7)
-- =============================================================================
create type public.report_category as enum (
  'misleading_listing', 'incorrect_facilities', 'inappropriate_content', 'suspected_fraud',
  'safety_concern', 'booking_problem', 'other'
);
create type public.report_status as enum ('submitted', 'under_review', 'resolved', 'dismissed');

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  category    public.report_category not null,
  description text not null check (char_length(description) between 20 and 3000),
  space_id    uuid references public.spaces (id) on delete set null,
  booking_id  uuid references public.bookings (id) on delete set null,
  status      public.report_status not null default 'submitted',
  resolution  text check (resolution is null or char_length(resolution) <= 2000),
  resolved_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_space_idx on public.reports (space_id);
create index reports_reporter_idx on public.reports (reporter_id, created_at desc);
create trigger reports_set_updated_at before update on public.reports for each row execute function private.set_updated_at();

-- Internal notes: a separate table, so they can never leak through a reporter's own row.
create table public.report_notes (
  id         uuid primary key default gen_random_uuid(),
  report_id  uuid not null references public.reports (id) on delete cascade,
  author_id  uuid references public.profiles (id) on delete set null,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index report_notes_report_idx on public.report_notes (report_id, created_at);

alter table public.reports enable row level security;
alter table public.report_notes enable row level security;
revoke all on public.reports, public.report_notes from anon, authenticated;
grant select on public.reports, public.report_notes to authenticated;
grant all on public.reports, public.report_notes to service_role;
create policy "reports_select_own_or_admin" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select private.is_admin()));
create policy "report_notes_select_admin" on public.report_notes for select to authenticated
  using ((select private.is_admin()));

create or replace function public.submit_report(
  p_category public.report_category, p_description text, p_space_id uuid default null, p_booking_id uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_space uuid := p_space_id; v_booking public.bookings; v_id uuid; v_label text;
begin
  if v_uid is null then raise exception 'You must be signed in.' using errcode = '42501'; end if;
  if char_length(trim(coalesce(p_description, ''))) not between 20 and 3000 then
    raise exception 'Describe the problem in 20 to 3000 characters.' using errcode = 'P0001';
  end if;
  if p_booking_id is not null then
    select * into v_booking from public.bookings where id = p_booking_id;
    if not found or not (v_booking.requester_id is not distinct from v_uid or private.can_manage_space(v_booking.space_id)) then
      raise exception 'Booking not found.' using errcode = '42501';
    end if;
    v_space := v_booking.space_id;
  elsif v_space is not null and not (private.can_view_space(v_space) or private.is_space_requester(v_space)) then
    raise exception 'Listing not found.' using errcode = '42501';
  end if;
  if v_space is null and p_category <> 'other' then
    raise exception 'Choose the listing or booking this report is about.' using errcode = 'P0001';
  end if;
  -- Serialise per reporter so parallel calls cannot get round the limit.
  perform 1 from public.profiles where id = v_uid for update;
  if (select count(*) from public.reports where reporter_id = v_uid and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'You have sent many reports today. Please try again tomorrow.' using errcode = 'P0001';
  end if;

  insert into public.reports (reporter_id, category, description, space_id, booking_id)
  values (v_uid, p_category, trim(p_description), v_space, p_booking_id) returning id into v_id;
  select space_name into v_label from public.spaces where id = v_space;
  perform private.notify(private.admin_ids(), 'report_submitted', 'New report',
    format('%s%s', initcap(replace(p_category::text, '_', ' ')), coalesce(' about ' || v_label, '')), 'report', v_id, 'admin');
  return v_id;
end;
$$;

-- p_note stays internal. p_resolution is shown to the reporter. p_provider_message,
-- if given, is sent to the space's managers without saying who reported.
create or replace function public.update_report(
  p_report_id uuid, p_status public.report_status, p_resolution text default null,
  p_note text default null, p_provider_message text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin(); v_report public.reports; v_label text;
  v_resolution text := nullif(trim(coalesce(p_resolution, '')), '');
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_message text := nullif(trim(coalesce(p_provider_message, '')), '');
begin
  select * into v_report from public.reports where id = p_report_id for update;
  if not found then raise exception 'Report not found.' using errcode = 'P0002'; end if;
  if p_status is null or (p_status = 'submitted' and v_report.status <> 'submitted') then
    raise exception 'A report cannot go back to submitted.' using errcode = 'P0001';
  end if;
  if p_status in ('resolved', 'dismissed') and coalesce(v_resolution, v_report.resolution) is null then
    raise exception 'Record what was decided before closing the report.' using errcode = 'P0001';
  end if;
  if v_message is not null and v_report.space_id is null then
    raise exception 'This report is not about a listing, so there is no provider to message.' using errcode = 'P0001';
  end if;
  select space_name into v_label from public.spaces where id = v_report.space_id;

  if v_note is not null then
    insert into public.report_notes (report_id, author_id, body) values (p_report_id, v_admin, v_note);
  end if;
  update public.reports
     set status = p_status, resolution = coalesce(v_resolution, resolution),
         resolved_at = case when p_status not in ('resolved', 'dismissed') then null
                            when v_report.status = p_status then resolved_at else now() end
   where id = p_report_id;

  if p_status <> v_report.status or v_resolution is not null then
    perform private.audit('report.' || case when p_status = v_report.status then 'updated' else p_status::text end, 'report', p_report_id,
      coalesce(v_label, 'General report'), jsonb_build_object('status', v_report.status), jsonb_build_object('status', p_status),
      jsonb_build_object('category', v_report.category, 'resolution', v_resolution));
    perform private.notify(array[v_report.reporter_id], 'report_updated', 'Your report was updated',
      case p_status when 'under_review' then 'The platform team is looking into your report.'
                    when 'resolved' then 'Your report was resolved. ' || coalesce(v_resolution, v_report.resolution)
                    when 'dismissed' then 'Your report was closed without action. ' || coalesce(v_resolution, v_report.resolution)
                    else 'There is an update on your report.' end,
      'report', p_report_id, 'reporter');
  elsif v_note is not null then
    perform private.audit('report.note_added', 'report', p_report_id, coalesce(v_label, 'General report'));
  end if;
  if v_message is not null then
    perform private.audit('report.provider_messaged', 'report', p_report_id, v_label, null, null, jsonb_build_object('message', v_message));
    perform private.notify(private.space_manager_ids(v_report.space_id), 'report_updated', 'Message about your listing',
      format('%s: %s', v_label, v_message), 'space', v_report.space_id, 'manager');
  end if;
end;
$$;

-- Enquiries: a question to the provider before (or instead of) a booking request.
create table public.space_enquiries (
  id         uuid primary key default gen_random_uuid(),
  space_id   uuid not null references public.spaces (id) on delete cascade,
  sender_id  uuid not null references public.profiles (id) on delete cascade,
  message    text not null check (char_length(message) between 10 and 1000),
  reply      text check (reply is null or char_length(reply) between 2 and 1000),
  replied_at timestamptz,
  created_at timestamptz not null default now()
);
create index space_enquiries_space_idx on public.space_enquiries (space_id, created_at desc);
create index space_enquiries_sender_idx on public.space_enquiries (sender_id, created_at desc);
alter table public.space_enquiries enable row level security;
revoke all on public.space_enquiries from anon, authenticated;
grant select on public.space_enquiries to authenticated;
grant all on public.space_enquiries to service_role;
create policy "space_enquiries_select_participants" on public.space_enquiries for select to authenticated
  using (sender_id = (select auth.uid()) or private.can_manage_space(space_id));

create or replace function public.send_enquiry(p_space_id uuid, p_message text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_space public.spaces; v_id uuid;
begin
  if v_uid is null then raise exception 'You must be signed in.' using errcode = '42501'; end if;
  perform private.assert_not_restricted();
  select * into v_space from public.spaces where id = p_space_id;
  if not found or v_space.listing_status <> 'published' then
    raise exception 'This space is not taking enquiries at the moment.' using errcode = 'P0001';
  end if;
  if private.can_manage_space(p_space_id) then
    raise exception 'You manage this space, so you cannot send it an enquiry.' using errcode = 'P0001';
  end if;
  if char_length(trim(coalesce(p_message, ''))) not between 10 and 1000 then
    raise exception 'Write your question in 10 to 1000 characters.' using errcode = 'P0001';
  end if;
  perform 1 from public.profiles where id = v_uid for update;
  if (select count(*) from public.space_enquiries where sender_id = v_uid and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'You have sent many enquiries today. Please try again tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.space_enquiries (space_id, sender_id, message) values (p_space_id, v_uid, trim(p_message)) returning id into v_id;
  perform private.notify(private.space_manager_ids(p_space_id), 'enquiry_received', 'New enquiry',
    format('Someone asked a question about %s.', v_space.space_name), 'enquiry', v_id, 'manager');
  return v_id;
end;
$$;

create or replace function public.reply_to_enquiry(p_enquiry_id uuid, p_reply text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_row public.space_enquiries; v_name text;
begin
  select * into v_row from public.space_enquiries where id = p_enquiry_id for update;
  if auth.uid() is null or not found or not private.can_manage_space(v_row.space_id) then
    raise exception 'Enquiry not found.' using errcode = '42501';
  end if;
  perform private.assert_not_restricted();
  if v_row.reply is not null then raise exception 'This enquiry already has a reply.' using errcode = 'P0001'; end if;
  if char_length(trim(coalesce(p_reply, ''))) not between 2 and 1000 then
    raise exception 'Write a reply of up to 1000 characters.' using errcode = 'P0001';
  end if;
  update public.space_enquiries set reply = trim(p_reply), replied_at = now() where id = p_enquiry_id;
  select space_name into v_name from public.spaces where id = v_row.space_id;
  perform private.notify(array[v_row.sender_id], 'enquiry_answered', 'Your enquiry was answered',
    format('The provider of %s replied to your question.', v_name), 'enquiry', p_enquiry_id, 'requester');
end;
$$;

-- Providers see the name of the person who sent an enquiry.
create or replace function public.get_enquiry_senders(p_enquiry_ids uuid[])
returns table (enquiry_id uuid, full_name text) language sql stable security definer set search_path = '' as $$
  select e.id, p.full_name from public.space_enquiries e join public.profiles p on p.id = e.sender_id
   where e.id = any (p_enquiry_ids) and private.can_manage_space(e.space_id);
$$;
