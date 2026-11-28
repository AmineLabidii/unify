-- Unify · study: resources, study groups, focus-timer preferences (milestone 4)
--
-- Resources: folders of files. A private folder is its owner's alone; a public folder is
-- readable by everyone at the university. Files live in the private Storage bucket "resources"
-- at <university>/<folder>/<file>, and Storage policies mirror the folder rules (set up at the
-- end of this file, only where Supabase Storage exists). Admins can remove a public folder
-- (audited).
-- Study groups: anyone at the university can browse them; students start and join them. A
-- group's contact (a chat link, a room) is shown to its members only.
-- Focus timer: each person's own preferences.


-- ─── Resources ────────────────────────────────────────────────────────────────

create table public.resource_folders (
  id             uuid primary key default gen_random_uuid(),
  university_id  uuid not null default app.my_university() references public.universities (id) on delete cascade,
  owner_id       text not null default app.uid() references public.user_profiles (id) on delete cascade,
  name           text not null check (length(btrim(name)) between 1 and 80),
  subject        text check (subject is null or length(subject) <= 80),
  visibility     text not null default 'private' check (visibility in ('private', 'public')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index resource_folders_university_idx on public.resource_folders (university_id, visibility, updated_at desc);
create index resource_folders_owner_idx on public.resource_folders (owner_id, updated_at desc);

create trigger resource_folders_touch
  before update on public.resource_folders
  for each row execute function app.touch_updated_at();

create table public.resources (
  id            uuid primary key default gen_random_uuid(),
  folder_id     uuid not null references public.resource_folders (id) on delete cascade,
  owner_id      text not null default app.uid() references public.user_profiles (id) on delete cascade,
  name          text not null check (length(btrim(name)) between 1 and 200),
  storage_path  text not null unique check (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[^/]+$'),
  mime_type     text check (mime_type is null or length(mime_type) <= 120),
  size_bytes    bigint check (size_bytes is null or size_bytes between 0 and 52428800),
  created_at    timestamptz not null default now()
);
create index resources_folder_idx on public.resources (folder_id, created_at desc);

-- A folder counts as updated whenever a file is added.
create function app.touch_folder() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.resource_folders set updated_at = now() where id = new.folder_id;
  return new;
end $$;
create trigger resources_touch_folder
  after insert on public.resources
  for each row execute function app.touch_folder();

create function app.can_read_folder(p_folder uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.resource_folders f
    where f.id = p_folder
      and app.my_role() is not null
      and (f.owner_id = app.uid() or (f.visibility = 'public' and f.university_id = app.my_university()))
  )
$$;

create function app.owns_folder(p_folder uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.resource_folders f
    where f.id = p_folder and f.owner_id = app.uid() and app.my_role() is not null
  )
$$;

revoke all on function app.can_read_folder(uuid), app.owns_folder(uuid), app.touch_folder() from public;
grant execute on function app.can_read_folder(uuid), app.owns_folder(uuid) to authenticated;

-- Admins remove a public folder that doesn't belong (its files go with it).
create function public.remove_resource_folder(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_folder public.resource_folders;
begin
  select * into v_folder from public.resource_folders where id = p_id for update;
  if not found or v_folder.visibility <> 'public' or not app.can_manage(v_folder.university_id) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if nullif(btrim(p_reason), '') is null then
    raise exception 'note_required' using errcode = 'P0001';
  end if;
  delete from public.resource_folders where id = p_id;
  perform app.audit('resource_folder.removed', 'resource_folder', p_id::text, v_folder.university_id,
                    jsonb_build_object('name', v_folder.name, 'reason', btrim(p_reason)));
end $$;


-- ─── Study groups ─────────────────────────────────────────────────────────────

create table public.study_groups (
  id             uuid primary key default gen_random_uuid(),
  university_id  uuid not null default app.my_university() references public.universities (id) on delete cascade,
  creator_id     text not null default app.uid() references public.user_profiles (id) on delete cascade,
  subject        text not null check (length(btrim(subject)) between 2 and 80),
  title          text not null check (length(btrim(title)) between 3 and 120),
  description    text check (description is null or length(description) <= 1000),
  meets          text check (meets is null or length(meets) <= 200),
  mode           text not null default 'in_person' check (mode in ('in_person', 'online', 'both')),
  capacity       smallint not null default 8 check (capacity between 2 and 50),
  contact        text check (contact is null or length(contact) <= 300),
  created_at     timestamptz not null default now()
);
create index study_groups_university_idx on public.study_groups (university_id, created_at desc);

create table public.study_group_members (
  group_id    uuid not null references public.study_groups (id) on delete cascade,
  student_id  text not null references public.user_profiles (id) on delete cascade,
  joined_at   timestamptz not null default now(),
  primary key (group_id, student_id)
);
create index study_group_members_student_idx on public.study_group_members (student_id);

-- Whoever starts a group is its first member.
create function app.join_own_group() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.study_group_members (group_id, student_id) values (new.id, new.creator_id) on conflict do nothing;
  return new;
end $$;
create trigger study_groups_creator_joins
  after insert on public.study_groups
  for each row execute function app.join_own_group();

revoke all on function app.join_own_group() from public;

-- The groups at the caller's university, with member counts, whether the caller is in each,
-- and the contact for groups the caller belongs to.
create function public.list_study_groups() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb)
  from (
    select g.id, g.subject, g.title, g.description, g.meets, g.mode, g.capacity, g.created_at,
           (select count(*) from public.study_group_members m where m.group_id = g.id) as members,
           exists (select 1 from public.study_group_members m where m.group_id = g.id and m.student_id = app.uid()) as joined,
           g.creator_id = app.uid() as mine,
           case when exists (select 1 from public.study_group_members m where m.group_id = g.id and m.student_id = app.uid())
                then g.contact end as contact
    from public.study_groups g
    where g.university_id = app.my_university() and app.my_role() is not null
  ) x
$$;

create function public.join_study_group(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_group public.study_groups;
begin
  if not app.has_role('student') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into v_group from public.study_groups where id = p_id and university_id = app.my_university() for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.study_group_members where group_id = p_id and student_id = app.uid()) then
    return;
  end if;
  if (select count(*) from public.study_group_members where group_id = p_id) >= v_group.capacity then
    raise exception 'group_full' using errcode = 'P0001';
  end if;
  insert into public.study_group_members (group_id, student_id) values (p_id, app.uid());
end $$;

-- Leaving; when the last member leaves, the group goes too.
create function public.leave_study_group(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.study_group_members where group_id = p_id and student_id = app.uid();
  delete from public.study_groups g
   where g.id = p_id and not exists (select 1 from public.study_group_members m where m.group_id = p_id);
end $$;


-- ─── Focus timer ──────────────────────────────────────────────────────────────

create table public.pomodoro_prefs (
  user_id        text primary key default app.uid() references public.user_profiles (id) on delete cascade,
  focus_minutes  smallint not null default 25 check (focus_minutes between 5 and 90),
  short_break    smallint not null default 5 check (short_break between 1 and 30),
  long_break     smallint not null default 15 check (long_break between 5 and 60),
  rounds         smallint not null default 4 check (rounds between 2 and 8),
  sound          text not null default 'chime' check (sound in ('chime', 'bell', 'none')),
  ambience       text not null default 'none' check (ambience in ('none', 'rain', 'waves', 'brown')),
  background     text not null default 'grove' check (background in ('grove', 'sea', 'dusk', 'paper')),
  updated_at     timestamptz not null default now()
);

create trigger pomodoro_prefs_touch
  before update on public.pomodoro_prefs
  for each row execute function app.touch_updated_at();


-- ─── Grants and row-level security ────────────────────────────────────────────

alter table public.resource_folders enable row level security;
alter table public.resources enable row level security;
alter table public.study_groups enable row level security;
alter table public.study_group_members enable row level security;
alter table public.pomodoro_prefs enable row level security;

revoke all on public.resource_folders, public.resources, public.study_groups, public.study_group_members, public.pomodoro_prefs
  from anon, authenticated;

grant select, insert, delete on public.resource_folders to authenticated;
grant update (name, subject, visibility) on public.resource_folders to authenticated;
grant select, insert, delete on public.resources to authenticated;
grant select, insert, delete on public.study_groups to authenticated;
grant select on public.study_group_members to authenticated;
grant update (subject, title, description, meets, mode, capacity, contact) on public.study_groups to authenticated;
grant select, insert, update on public.pomodoro_prefs to authenticated;

create policy "People read folders they can see"
  on public.resource_folders for select to authenticated
  using (app.my_role() is not null
         and (owner_id = app.uid() or (visibility = 'public' and university_id = app.my_university())));
create policy "People create their own folders"
  on public.resource_folders for insert to authenticated
  with check (owner_id = app.uid() and university_id = app.my_university());
create policy "Owners edit their folders"
  on public.resource_folders for update to authenticated
  using (owner_id = app.uid() and app.my_role() is not null) with check (owner_id = app.uid());
create policy "Owners delete their folders"
  on public.resource_folders for delete to authenticated
  using (owner_id = app.uid() and app.my_role() is not null);

create policy "People read files in folders they can see"
  on public.resources for select to authenticated
  using (app.can_read_folder(folder_id));
create policy "Owners add files to their folders"
  on public.resources for insert to authenticated
  with check (owner_id = app.uid() and app.owns_folder(folder_id)
              and split_part(storage_path, '/', 2) = folder_id::text
              and split_part(storage_path, '/', 1) = app.my_university()::text);
create policy "Owners delete files from their folders"
  on public.resources for delete to authenticated
  using (app.owns_folder(folder_id));

-- Study groups are browsed through list_study_groups() (which hides contacts from non-members);
-- direct reads are limited to the groups you're in.
create policy "Members read their groups"
  on public.study_groups for select to authenticated
  using (creator_id = app.uid()
         or exists (select 1 from public.study_group_members m where m.group_id = id and m.student_id = app.uid()));
create policy "Members see their own memberships"
  on public.study_group_members for select to authenticated
  using (student_id = app.uid());
create policy "Students start groups at their university"
  on public.study_groups for insert to authenticated
  with check (creator_id = app.uid() and university_id = app.my_university() and app.has_role('student'));
create policy "Creators edit their groups"
  on public.study_groups for update to authenticated
  using (creator_id = app.uid() and app.my_role() is not null) with check (creator_id = app.uid());
create policy "Creators delete their groups"
  on public.study_groups for delete to authenticated
  using (creator_id = app.uid() and app.my_role() is not null);

create policy "People read their own focus settings"
  on public.pomodoro_prefs for select to authenticated using (user_id = app.uid());
create policy "People save their own focus settings"
  on public.pomodoro_prefs for insert to authenticated with check (user_id = app.uid() and app.my_role() is not null);
create policy "People change their own focus settings"
  on public.pomodoro_prefs for update to authenticated using (user_id = app.uid()) with check (user_id = app.uid());

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.remove_resource_folder(uuid, text)',
    'public.list_study_groups()',
    'public.join_study_group(uuid)',
    'public.leave_study_group(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end $$;


-- ─── Storage (Supabase only) ──────────────────────────────────────────────────

-- The private "resources" bucket and its policies. Paths are <university>/<folder>/<file>.
-- Skipped where the storage schema doesn't exist (the in-process test database).
do $$
begin
  if to_regclass('storage.objects') is null then
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit)
  values ('resources', 'resources', false, 52428800)
  on conflict (id) do nothing;

  execute $p$
    create policy "Read resources in folders you can see" on storage.objects for select to authenticated
    using (bucket_id = 'resources' and app.can_read_folder(((storage.foldername(name))[2])::uuid))
  $p$;
  execute $p$
    create policy "Upload resources into your own folders" on storage.objects for insert to authenticated
    with check (bucket_id = 'resources'
                and (storage.foldername(name))[1] = app.my_university()::text
                and app.owns_folder(((storage.foldername(name))[2])::uuid))
  $p$;
  execute $p$
    create policy "Delete resources from your own folders" on storage.objects for delete to authenticated
    using (bucket_id = 'resources' and app.owns_folder(((storage.foldername(name))[2])::uuid))
  $p$;
  -- When an admin removes a shared folder (remove_resource_folder), the app deletes its files too.
  execute $p$
    create policy "Admins delete files at their university" on storage.objects for delete to authenticated
    using (bucket_id = 'resources' and app.can_manage(((storage.foldername(name))[1])::uuid))
  $p$;
end $$;
