-- Unify · Storage read rules for lost-and-found photos
--
-- Supabase Storage needs read access to a file to upload it (the upload returns the new row) and
-- to delete it (the delete returns the rows it removed). The lost-photos bucket only let people
-- read the post's *current* photo, so on a real project:
--   - an upload failed with "new row violates row-level security policy", because a new file
--     isn't anyone's photo yet;
--   - replacing or taking down a photo, and an admin removing a photo or a post, left the old file
--     in Storage for good, because once the post stopped pointing at it nobody could read it, so
--     nobody could delete it.
-- (supabase/tests/storage.test.mjs drives Storage the way its API does and shows both.)
--
-- Two read rules fix that without opening anything to other students:
--   - the poster reads every file in their own post's folder (they put those files there);
--   - the university's admins read every lost-and-found file at their university (they already
--     see every post and photo there, and they clean up after moderation).
-- Other students still see a photo only while it is the current photo of a post they can see.
-- Study files need no change: their owner and admins already read them through the folder, and
-- the app deletes a removed folder's files before the folder.
do $$
begin
  if to_regclass('storage.objects') is null then
    return;
  end if;
  execute $p$
    create policy "Posters see the files of their own posts" on storage.objects for select to authenticated
    using (bucket_id = 'lost-photos' and app.owns_lost_item(((storage.foldername(name))[2])::uuid))
  $p$;
  execute $p$
    create policy "Admins see lost-and-found files at their university" on storage.objects for select to authenticated
    using (bucket_id = 'lost-photos' and app.can_manage(((storage.foldername(name))[1])::uuid))
  $p$;
end $$;
