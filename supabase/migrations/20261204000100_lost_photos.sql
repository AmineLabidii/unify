-- Lost and found gets one photo per post (the owner said yes, with moderation, on 2026-11-28).
--
-- Photos live in the private Storage bucket "lost-photos" at <university>/<post>/<time>.jpg. The
-- phone resizes and re-encodes them before upload, which also drops the camera's location data.
-- The poster adds, replaces and removes the photo; people who can see the post see the photo
-- through a signed link; admins take a photo down with a reason, on the audit trail.
--
-- Reading a file needs it to be the post's current photo (photo_path), not just to sit in the
-- post's folder. So clearing photo_path ends access at once, even before the file is deleted.

alter table public.lost_items
  add column photo_path text,
  add constraint lost_items_photo_path check (
    photo_path is null
    or (photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9]{10,16}\.jpg$'
        and split_part(photo_path, '/', 1) = university_id::text
        and split_part(photo_path, '/', 2) = id::text)
  );
create index lost_items_photo_idx on public.lost_items (photo_path) where photo_path is not null;

-- Posters set it through the existing "Posters edit their own items" policy.
grant update (photo_path) on public.lost_items to authenticated;


-- ─── Helpers for the Storage policies ─────────────────────────────────────────

-- The signed-in person may see this file: it is the current photo of a post they can see.
create function app.can_see_lost_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lost_items i
    where i.photo_path = p_name
      and app.my_role() is not null
      and i.university_id = app.my_university()
      and (i.status = 'open' or i.reporter_id = app.uid() or app.has_role('admin'))
  )
$$;

-- The signed-in person posted this item.
create function app.owns_lost_item(p_item uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lost_items i
    where i.id = p_item and i.reporter_id = app.uid() and app.my_role() is not null
  )
$$;

revoke all on function app.can_see_lost_photo(text), app.owns_lost_item(uuid) from public;
grant execute on function app.can_see_lost_photo(text), app.owns_lost_item(uuid) to authenticated;


-- ─── API: admins ──────────────────────────────────────────────────────────────

-- An admin takes a photo down (it breaks the rules, or shows someone's private data) and says why.
-- The post stays. Returns the photo's path, so the app can delete the file.
create function public.remove_lost_item_photo(p_id uuid, p_reason text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_item public.lost_items;
begin
  select * into v_item from public.lost_items where id = p_id for update;
  if not found or not app.can_manage(v_item.university_id) or v_item.photo_path is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if nullif(btrim(p_reason), '') is null then
    raise exception 'note_required' using errcode = 'P0001';
  end if;
  update public.lost_items set photo_path = null where id = p_id;
  perform app.audit('lost_item.photo_removed', 'lost_item', p_id::text, v_item.university_id,
                    jsonb_build_object('title', v_item.title, 'reason', btrim(p_reason)));
  return v_item.photo_path;
end $$;

revoke all on function public.remove_lost_item_photo(uuid, text) from public, anon;
grant execute on function public.remove_lost_item_photo(uuid, text) to authenticated;


-- ─── Storage (Supabase only) ──────────────────────────────────────────────────

-- The private "lost-photos" bucket (JPEG, 5 MB at most) and its policies. Paths are
-- <university>/<post>/<time>.jpg. Skipped where Storage doesn't exist (the test database).
do $$
begin
  if to_regclass('storage.objects') is null then
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('lost-photos', 'lost-photos', false, 5242880, array['image/jpeg'])
  on conflict (id) do nothing;

  execute $p$
    create policy "See photos of posts you can see" on storage.objects for select to authenticated
    using (bucket_id = 'lost-photos' and app.can_see_lost_photo(name))
  $p$;
  execute $p$
    create policy "Add photos to your own posts" on storage.objects for insert to authenticated
    with check (bucket_id = 'lost-photos'
                and (storage.foldername(name))[1] = app.my_university()::text
                and app.owns_lost_item(((storage.foldername(name))[2])::uuid))
  $p$;
  execute $p$
    create policy "Delete photos from your own posts" on storage.objects for delete to authenticated
    using (bucket_id = 'lost-photos' and app.owns_lost_item(((storage.foldername(name))[2])::uuid))
  $p$;
  execute $p$
    create policy "Admins delete lost-and-found photos at their university" on storage.objects for delete to authenticated
    using (bucket_id = 'lost-photos' and app.can_manage(((storage.foldername(name))[1])::uuid))
  $p$;
end $$;
