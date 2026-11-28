-- Unify · announcements, club events and following (milestone 4)
--
-- Two streams in one table. The administration posts news with the brief's flags (Important,
-- Opportunity, Deadline, Info). Club accounts post events: hackathons, competitions, workshops,
-- shows, talks. Students follow clubs. Moderation happens after posting: an admin of the
-- university can hide any post, with a reason the author can read, and it is audited.
--
-- Everyone reads only their own university's posts. Writes go through the functions below.


-- ─── Tables ───────────────────────────────────────────────────────────────────

create table public.announcements (
  id             uuid primary key default gen_random_uuid(),
  university_id  uuid not null references public.universities (id) on delete cascade,
  stream         text not null check (stream in ('admin', 'club')),
  club_id        uuid references public.clubs (id) on delete cascade,
  author_id      text not null references public.user_profiles (id),
  title          text not null check (length(btrim(title)) between 3 and 140),
  body           text not null check (length(btrim(body)) between 1 and 4000),
  flag           text check (flag in ('important', 'opportunity', 'deadline', 'info')),
  category       text check (category in ('hackathon', 'competition', 'workshop', 'show', 'talk', 'other')),
  -- An event's start (club posts) or a deadline's date (admin posts). Optional.
  starts_at      timestamptz,
  ends_at        timestamptz,
  place          text check (place is null or length(btrim(place)) between 1 and 200),
  online         boolean not null default false,
  link           text check (link is null or (length(link) <= 500 and link ~ '^https?://[^[:space:]]+$')),
  status         text not null default 'published' check (status in ('published', 'hidden')),
  hidden_reason  text check (hidden_reason is null or length(hidden_reason) <= 500),
  hidden_by      text,
  hidden_at      timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check ((stream = 'admin' and flag is not null and club_id is null and category is null)
      or (stream = 'club' and club_id is not null and category is not null and flag is null)),
  check (ends_at is null or (starts_at is not null and ends_at >= starts_at)),
  check ((status = 'hidden') = (hidden_at is not null))
);
create index announcements_feed_idx on public.announcements (university_id, stream, created_at desc);
create index announcements_upcoming_idx on public.announcements (university_id, starts_at) where starts_at is not null;
create index announcements_club_idx on public.announcements (club_id, created_at desc);

create trigger announcements_touch
  before update on public.announcements
  for each row execute function app.touch_updated_at();

create table public.club_follows (
  student_id  text not null references public.user_profiles (id) on delete cascade,
  club_id     uuid not null references public.clubs (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (student_id, club_id)
);
create index club_follows_club_idx on public.club_follows (club_id);


-- ─── Helpers ──────────────────────────────────────────────────────────────────

-- The caller's club (club accounts only), while the account and the club are active.
create function app.my_club() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.club_id
  from public.user_profiles p
  join public.clubs c on c.id = p.club_id and c.status = 'active'
  where p.id = app.uid() and p.status = 'active' and p.role = 'club'
$$;

revoke all on function app.my_club() from public;
grant execute on function app.my_club() to authenticated;


-- ─── API ──────────────────────────────────────────────────────────────────────

-- Publish a post. Admins post to the administration stream (a flag is required); club
-- accounts post events to the club stream for their own club (a category is required).
create function public.create_announcement(
  p_title     text,
  p_body      text,
  p_flag      text default null,
  p_category  text default null,
  p_starts_at timestamptz default null,
  p_ends_at   timestamptz default null,
  p_place     text default null,
  p_online    boolean default false,
  p_link      text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid   text := app.uid();
  v_club  uuid;
  v_id    uuid;
  v_stream text;
begin
  if app.has_role('admin') then
    v_stream := 'admin';
  elsif app.has_role('club') then
    v_club := app.my_club();
    if v_club is null then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
    v_stream := 'club';
  else
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  begin
    insert into public.announcements (university_id, stream, club_id, author_id, title, body, flag, category,
                                      starts_at, ends_at, place, online, link)
    values (app.my_university(), v_stream, v_club, v_uid, btrim(p_title), btrim(p_body),
            case when v_stream = 'admin' then p_flag end,
            case when v_stream = 'club' then p_category end,
            p_starts_at, p_ends_at, nullif(btrim(p_place), ''), coalesce(p_online, false), nullif(btrim(p_link), ''))
    returning id into v_id;
  exception when check_violation or not_null_violation then
    raise exception 'invalid_input' using errcode = 'P0001';
  end;

  perform app.audit('announcement.published', 'announcement', v_id::text, app.my_university(),
                    jsonb_build_object('stream', v_stream, 'title', btrim(p_title)));
  return v_id;
end $$;

-- Edit your own post. A hidden post stays hidden.
create function public.update_announcement(
  p_id        uuid,
  p_title     text,
  p_body      text,
  p_flag      text default null,
  p_category  text default null,
  p_starts_at timestamptz default null,
  p_ends_at   timestamptz default null,
  p_place     text default null,
  p_online    boolean default false,
  p_link      text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_post public.announcements;
begin
  select * into v_post from public.announcements where id = p_id for update;
  if not found or v_post.author_id <> app.uid() or app.my_role() is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  begin
    update public.announcements set
      title = btrim(p_title), body = btrim(p_body),
      flag = case when stream = 'admin' then p_flag end,
      category = case when stream = 'club' then p_category end,
      starts_at = p_starts_at, ends_at = p_ends_at,
      place = nullif(btrim(p_place), ''), online = coalesce(p_online, false), link = nullif(btrim(p_link), '')
    where id = p_id;
  exception when check_violation or not_null_violation then
    raise exception 'invalid_input' using errcode = 'P0001';
  end;
  perform app.audit('announcement.edited', 'announcement', p_id::text, v_post.university_id,
                    jsonb_build_object('stream', v_post.stream, 'title', btrim(p_title)));
end $$;

create function public.delete_announcement(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_post public.announcements;
begin
  select * into v_post from public.announcements where id = p_id for update;
  if not found or v_post.author_id <> app.uid() or app.my_role() is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  delete from public.announcements where id = p_id;
  perform app.audit('announcement.deleted', 'announcement', p_id::text, v_post.university_id,
                    jsonb_build_object('stream', v_post.stream, 'title', v_post.title));
end $$;

-- Moderation after posting: an admin of the university (or the owner) hides a post with a
-- reason the author can read, or restores it.
create function public.moderate_announcement(p_id uuid, p_hide boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_post public.announcements;
begin
  select * into v_post from public.announcements where id = p_id for update;
  if not found or not app.can_manage(v_post.university_id) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if p_hide then
    if nullif(btrim(p_reason), '') is null then
      raise exception 'note_required' using errcode = 'P0001';
    end if;
    update public.announcements
       set status = 'hidden', hidden_reason = btrim(p_reason), hidden_by = app.uid(), hidden_at = now()
     where id = p_id;
    perform app.audit('announcement.hidden', 'announcement', p_id::text, v_post.university_id,
                      jsonb_build_object('stream', v_post.stream, 'title', v_post.title, 'reason', btrim(p_reason)));
  else
    update public.announcements
       set status = 'published', hidden_reason = null, hidden_by = null, hidden_at = null
     where id = p_id;
    perform app.audit('announcement.restored', 'announcement', p_id::text, v_post.university_id,
                      jsonb_build_object('stream', v_post.stream, 'title', v_post.title));
  end if;
end $$;

-- The clubs of the caller's university, with follower counts and whether the caller follows.
create function public.list_clubs() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x.name), '[]'::jsonb)
  from (
    select c.id, c.name, c.description,
           (select count(*) from public.club_follows f where f.club_id = c.id) as followers,
           exists (select 1 from public.club_follows f where f.club_id = c.id and f.student_id = app.uid()) as following,
           (select count(*) from public.announcements a
             where a.club_id = c.id and a.status = 'published' and a.starts_at > now()) as upcoming
    from public.clubs c
    where c.status = 'active' and c.university_id = app.my_university() and app.my_role() is not null
  ) x
$$;

-- A club account edits its public description.
create function public.update_my_club(p_description text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_club uuid := app.my_club();
begin
  if v_club is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_description is not null and length(p_description) > 2000 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  update public.clubs set description = nullif(btrim(p_description), '') where id = v_club;
  perform app.audit('club.updated', 'club', v_club::text, app.my_university());
end $$;


-- ─── Grants and row-level security ────────────────────────────────────────────

alter table public.announcements enable row level security;
alter table public.club_follows enable row level security;

revoke all on public.announcements, public.club_follows from anon, authenticated;
grant select on public.announcements to authenticated;
grant select, insert, delete on public.club_follows to authenticated;

create policy "Members read their university's published posts"
  on public.announcements for select to authenticated
  using (
    university_id = app.my_university()
    and (status = 'published'
         or author_id = app.uid()
         or app.has_role('admin')
         or (stream = 'club' and club_id = app.my_club()))
  );
create policy "The owner reads every post"
  on public.announcements for select to authenticated
  using (app.has_role('owner'));

create policy "Students see whom they follow"
  on public.club_follows for select to authenticated
  using (student_id = app.uid());
create policy "Students follow active clubs at their university"
  on public.club_follows for insert to authenticated
  with check (
    student_id = app.uid() and app.has_role('student')
    and exists (select 1 from public.clubs c
                where c.id = club_id and c.status = 'active' and c.university_id = app.my_university())
  );
create policy "Students unfollow"
  on public.club_follows for delete to authenticated
  using (student_id = app.uid());

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.create_announcement(text, text, text, text, timestamptz, timestamptz, text, boolean, text)',
    'public.update_announcement(uuid, text, text, text, text, timestamptz, timestamptz, text, boolean, text)',
    'public.delete_announcement(uuid)',
    'public.moderate_announcement(uuid, boolean, text)',
    'public.list_clubs()',
    'public.update_my_club(text)'
  ] loop
    execute format('revoke all on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end $$;
