-- =============================================================================
-- 1300 · Listing approval workflow (Checkpoint 7)
--
--   draft -> pending_approval -> published (approved)
--                             -> changes_requested -> pending_approval
--                             -> rejected          -> pending_approval
--   published <-> unpublished  (the provider's own pause switch)
--
-- Only review_listing() can approve. Listings that were already public before
-- this migration stay public and are queued for a first review.
-- =============================================================================
alter table public.spaces
  add column if not exists submitted_at timestamptz,
  add column if not exists approved_at timestamptz,
  add column if not exists edited_since_review boolean not null default false;

comment on column public.spaces.edited_since_review is
  'True when public details of an approved listing changed after the review. It stays public but returns to the review queue.';

alter table public.spaces disable trigger spaces_set_updated_at;
update public.spaces set approved_at = now(), edited_since_review = true
 where listing_status in ('published', 'unpublished') and approved_at is null;
alter table public.spaces enable trigger spaces_set_updated_at;

grant select (submitted_at, approved_at, edited_since_review) on public.spaces to authenticated;
create index spaces_review_queue_idx on public.spaces (listing_status, submitted_at);

create table public.listing_reviews (
  id         uuid primary key default gen_random_uuid(),
  space_id   uuid not null references public.spaces (id) on delete cascade,
  action     text not null check (action in ('submitted', 'approved', 'changes_requested', 'rejected')),
  comments   text check (comments is null or char_length(comments) <= 2000),
  actor_id   uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index listing_reviews_space_idx on public.listing_reviews (space_id, created_at desc);
alter table public.listing_reviews enable row level security;
revoke all on public.listing_reviews from anon, authenticated;
grant select (id, space_id, action, comments, created_at) on public.listing_reviews to authenticated;
grant all on public.listing_reviews to service_role;
create policy "listing_reviews_select_managers_or_admin" on public.listing_reviews for select to authenticated
  using (private.can_manage_space(space_id) or (select private.is_admin()));

-- Status rules. Runs after spaces_guard_write (BEFORE triggers fire by name).
create or replace function private.guard_listing_status()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_disabled jsonb := (select value from public.platform_settings where key = 'taxonomy');
begin
  -- Direct database / service-role writes and trusted functions decide for themselves.
  if auth.uid() is null or private.trusted_write() then
    if new.listing_status = 'published' and new.approved_at is null then new.approved_at := now(); end if;
    return new;
  end if;

  -- Categories and activities an administrator has switched off can't be newly chosen.
  if v_disabled is not null then
    if (tg_op = 'INSERT' or new.category is distinct from old.category)
       and coalesce(v_disabled -> 'disabled_categories', '[]') ? new.category::text then
      raise exception 'This space type is no longer offered for listings. Choose another one.' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from unnest(new.suitable_purposes) p
       where coalesce(v_disabled -> 'disabled_purposes', '[]') ? p::text
         and (tg_op = 'INSERT' or not (p = any (old.suitable_purposes)))
    ) then
      raise exception 'One of the chosen activities is no longer offered. Remove it and try again.' using errcode = 'P0001';
    end if;
  end if;

  if tg_op = 'INSERT' then
    if new.listing_status not in ('draft', 'pending_approval') then
      raise exception 'New listings need approval before they are public. Submit the listing for review.' using errcode = 'P0001';
    end if;
    if new.listing_status = 'pending_approval' then new.submitted_at := now(); end if;
    return new;
  end if;

  if old.listing_status = 'archived' then
    raise exception 'Archived listings cannot be changed.' using errcode = 'P0001';
  end if;

  if old.approved_at is not null and
     (new.space_name, new.category, new.description, new.address, new.neighbourhood, new.city, new.state, new.postal_code,
      new.usage_rules, new.suitable_purposes, new.organization_id)
     is distinct from
     (old.space_name, old.category, old.description, old.address, old.neighbourhood, old.city, old.state, old.postal_code,
      old.usage_rules, old.suitable_purposes, old.organization_id) then
    new.edited_since_review := true;
  end if;

  if new.listing_status is distinct from old.listing_status then
    if new.listing_status = 'published' then
      if old.listing_status <> 'unpublished' or old.approved_at is null then
        raise exception 'This listing needs approval before it is public. Submit it for review.' using errcode = 'P0001';
      elsif new.edited_since_review then
        raise exception 'This listing changed since it was approved. Submit it for review to make it public again.' using errcode = 'P0001';
      end if;
    elsif new.listing_status = 'pending_approval' then
      if old.listing_status not in ('draft', 'unpublished', 'changes_requested', 'rejected') then
        raise exception 'This listing cannot be submitted for review now.' using errcode = 'P0001';
      end if;
      new.submitted_at := now();
    elsif new.listing_status = 'unpublished' then
      if old.listing_status <> 'published' then
        raise exception 'Only a public listing can be unpublished.' using errcode = 'P0001';
      end if;
    elsif new.listing_status = 'draft' then
      if old.listing_status = 'published' then
        raise exception 'Unpublish the listing first.' using errcode = 'P0001';
      end if;
    else
      -- changes_requested / rejected: administrators only. archived: delete_space() only.
      raise exception 'You cannot set that listing status.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger spaces_guard_z_status before insert or update on public.spaces
  for each row execute function private.guard_listing_status();

-- New photos on an approved listing also send it back to the review queue.
create or replace function private.flag_photo_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    update public.spaces set edited_since_review = true
     where id = new.space_id and approved_at is not null and not edited_since_review;
  end if;
  return null;
end;
$$;
create trigger space_photos_flag_review after insert on public.space_photos
  for each row execute function private.flag_photo_change();

create or replace function private.on_listing_status_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.listing_status = 'pending_approval' and (tg_op = 'INSERT' or old.listing_status is distinct from new.listing_status) then
    insert into public.listing_reviews (space_id, action, actor_id) values (new.id, 'submitted', auth.uid());
    perform private.notify(private.admin_ids(), 'listing_submitted', 'Listing to review',
      format('%s in %s was submitted for approval.', new.space_name, new.city), 'space', new.id, 'admin');
  elsif tg_op = 'UPDATE' and new.edited_since_review and not old.edited_since_review and new.listing_status = 'published' then
    perform private.notify(private.admin_ids(), 'listing_updated', 'Approved listing changed',
      format('%s was edited after it was approved.', new.space_name), 'space', new.id, 'admin');
  end if;
  return null;
end;
$$;
create trigger spaces_status_events after insert or update on public.spaces
  for each row execute function private.on_listing_status_change();

create or replace function public.review_listing(p_space_id uuid, p_decision text, p_comments text default null)
returns public.listing_status language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_space public.spaces;
  v_comments text := nullif(trim(coalesce(p_comments, '')), '');
  v_status public.listing_status;
begin
  if p_decision not in ('approved', 'changes_requested', 'rejected') then
    raise exception 'Unknown decision.' using errcode = 'P0001';
  end if;
  if p_decision <> 'approved' and v_comments is null then
    raise exception 'Tell the provider the reason for this decision.' using errcode = 'P0001';
  end if;
  if char_length(v_comments) > 2000 then
    raise exception 'Keep the comments under 2000 characters.' using errcode = 'P0001';
  end if;

  select * into v_space from public.spaces where id = p_space_id for update;
  if not found then raise exception 'Listing not found.' using errcode = 'P0002'; end if;
  if v_space.listing_status not in ('pending_approval', 'published', 'unpublished') then
    raise exception 'Only submitted or approved listings can be reviewed.' using errcode = 'P0001';
  end if;
  if p_decision = 'approved' and v_space.listing_status = 'published' and not v_space.edited_since_review then
    raise exception 'This listing is already approved.' using errcode = 'P0001';
  end if;

  v_status := case
    when p_decision = 'approved' and v_space.listing_status = 'unpublished' then 'unpublished' -- the provider's pause is respected
    when p_decision = 'approved' then 'published'
    when p_decision = 'rejected' then 'rejected'
    else 'changes_requested' end;

  perform set_config('app.trusted_write', 'on', true);
  update public.spaces
     set listing_status = v_status,
         edited_since_review = false,
         approved_at = case when p_decision = 'approved' then now() else null end
   where id = p_space_id;
  perform set_config('app.trusted_write', 'off', true);

  insert into public.listing_reviews (space_id, action, comments, actor_id) values (p_space_id, p_decision, v_comments, v_admin);
  perform private.audit('listing.' || p_decision, 'space', p_space_id, v_space.space_name,
    jsonb_build_object('status', v_space.listing_status), jsonb_build_object('status', v_status), jsonb_build_object('comments', v_comments));
  perform private.notify(private.space_manager_ids(p_space_id),
    ('listing_' || p_decision)::public.notification_type,
    case p_decision when 'approved' then 'Listing approved' when 'rejected' then 'Listing not approved' else 'Changes needed on your listing' end,
    case p_decision
      when 'approved' then format('%s has been reviewed and approved.', v_space.space_name)
      when 'rejected' then format('%s is not public. Reason: %s', v_space.space_name, v_comments)
      else format('Please update %s: %s', v_space.space_name, v_comments) end,
    'space', p_space_id, 'manager');
  return v_status;
end;
$$;

-- delete_space(): as before, plus archive (never erase) listings with moderation
-- records, and write the 'archived' status through the trusted path.
create or replace function public.delete_space(p_space_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_space public.spaces;
begin
  if v_uid is null then raise exception 'You must be signed in.' using errcode = '42501'; end if;
  select * into v_space from public.spaces where id = p_space_id for update;
  if not found or not private.can_manage_space(p_space_id) then
    raise exception 'Listing not found, or you are not allowed to delete it.' using errcode = '42501';
  end if;
  if exists (select 1 from public.bookings b where b.space_id = p_space_id and b.status = 'accepted'
                and lower(b.slot) > now() at time zone v_space.timezone) then
    raise exception 'This listing has upcoming accepted bookings. Cancel them (with a reason for the requester) before deleting the listing.'
      using errcode = 'P0001';
  end if;

  if exists (select 1 from public.bookings where space_id = p_space_id)
     or exists (select 1 from public.reports where space_id = p_space_id)
     or exists (select 1 from public.verification_requests where space_id = p_space_id) then
    update public.bookings
       set status = 'cancelled', cancelled_at = now(), cancelled_by = v_uid,
           cancellation_reason = 'The listing was removed by its provider.'
     where space_id = p_space_id and status = 'pending';
    update public.verification_requests set status = 'withdrawn'
     where space_id = p_space_id and status in ('draft', 'pending', 'under_review', 'changes_requested');
    perform set_config('app.trusted_write', 'on', true);
    update public.spaces set listing_status = 'archived' where id = p_space_id;
    perform set_config('app.trusted_write', 'off', true);
    delete from public.favorites where space_id = p_space_id;
    return 'archived';
  end if;

  delete from public.spaces where id = p_space_id;
  return 'deleted';
end;
$$;

-- When a listing is deleted its row is gone before the app removes the photo
-- files, so "can manage this space" is no longer true and the files stayed
-- behind. Let people remove their own uploads once the space no longer exists.
create or replace function private.space_exists(p_space uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.spaces where id = p_space);
$$;
create policy "space_photos_objects_select_own_orphans" on storage.objects for select to authenticated
  using (bucket_id = 'space-photos' and owner_id = (select auth.uid())::text
         and not private.space_exists(private.try_uuid((storage.foldername(name))[1])));
create policy "space_photos_objects_delete_own_orphans" on storage.objects for delete to authenticated
  using (bucket_id = 'space-photos' and owner_id = (select auth.uid())::text
         and not private.space_exists(private.try_uuid((storage.foldername(name))[1])));
