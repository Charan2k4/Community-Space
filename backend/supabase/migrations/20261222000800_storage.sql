-- =============================================================================
-- 0800 · Storage buckets and access policies
--
-- space-photos  (public bucket)
--   Listing photos are meant to be seen by everyone, so a public bucket is used:
--   images are served from Supabase's CDN with long-lived public URLs and work
--   directly with next/image. File paths are "{space_id}/{random-uuid}.{ext}"
--   (unguessable). Only people who can manage the space may upload, replace or
--   delete files in that space's folder.
--
-- profile-photos  (public bucket)
--   Path "{user_id}/{random-uuid}.{ext}". Only the account owner may write.
--
-- organization-documents is NOT created: document uploads are not part of
-- Checkpoints 1-5. When added (verification, Checkpoint 6) it must be PRIVATE
-- and served with signed URLs.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('space-photos', 'space-photos', true, 5242880,
   array['image/jpeg', 'image/png', 'image/webp']),
  ('profile-photos', 'profile-photos', true, 2097152,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- space-photos -----------------------------------------------------------------
create policy "space_photos_objects_select_visible"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'space-photos'
    and private.can_view_space(private.try_uuid((storage.foldername(name))[1]))
  );

create policy "space_photos_objects_insert_managers"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'space-photos'
    and private.can_manage_space(private.try_uuid((storage.foldername(name))[1]))
  );

create policy "space_photos_objects_update_managers"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'space-photos'
    and private.can_manage_space(private.try_uuid((storage.foldername(name))[1]))
  )
  with check (
    bucket_id = 'space-photos'
    and private.can_manage_space(private.try_uuid((storage.foldername(name))[1]))
  );

create policy "space_photos_objects_delete_managers"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'space-photos'
    and private.can_manage_space(private.try_uuid((storage.foldername(name))[1]))
  );

-- profile-photos ---------------------------------------------------------------
create policy "profile_photos_objects_select_all"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'profile-photos');

create policy "profile_photos_objects_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "profile_photos_objects_update_own"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "profile_photos_objects_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
