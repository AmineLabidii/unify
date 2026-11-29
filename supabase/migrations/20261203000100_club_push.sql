-- Push notifications when a club a student follows posts (the owner said yes on 2026-11-28).
--
-- Phones register an Expo push token for the signed-in student (one row per device). When a club
-- publishes a post, a Supabase database webhook calls the Edge Function notify-club-post, which
-- claims the post here (once) and gets the tokens of the club's followers, then sends through
-- Expo's push service. Setup: docs/SETUP.md, step 12.
--
-- Nothing about health ever goes through push: only club posts, and the notification carries the
-- club's name and the post's title, which every student at the university can read anyway.

create table public.push_tokens (
  token       text primary key check (token ~ '^Expo(nent)?PushToken\[[^][:space:]]{1,200}\]$'),
  user_id     text not null references public.user_profiles (id) on delete cascade,
  platform    text not null check (platform in ('ios', 'android')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

-- Which club posts have been pushed already, so a repeated webhook call never sends twice.
create table app.club_post_pushes (
  post_id     uuid primary key references public.announcements (id) on delete cascade,
  sent_at     timestamptz not null default now()
);


-- ─── API: students ────────────────────────────────────────────────────────────

-- This device should get club posts for the signed-in student. A token that belonged to someone
-- else (the same phone, another account) moves to them.
create function public.register_push_token(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.has_role('student') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  begin
    insert into public.push_tokens (token, user_id, platform)
    values (btrim(p_token), app.uid(), p_platform)
    on conflict (token) do update
      set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
  exception when check_violation or not_null_violation then
    raise exception 'invalid_input' using errcode = 'P0001';
  end;
end $$;

-- This device should stop getting them (switched off, or signing out).
create function public.unregister_push_token(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_tokens where token = btrim(p_token) and user_id = app.uid();
$$;


-- ─── API: the notify-club-post Edge Function (service role only) ────────────────

-- Claims a new club post for pushing and returns who should get it: the tokens of active
-- students at the post's university who follow the club. Returns null if the post isn't a
-- published club post from the last day, or was claimed before.
create function public.claim_club_post_push(p_post uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_post  public.announcements;
begin
  select * into v_post from public.announcements
   where id = p_post and stream = 'club' and status = 'published' and created_at > now() - interval '1 day';
  if not found then
    return null;
  end if;
  insert into app.club_post_pushes (post_id) values (p_post) on conflict do nothing;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'post', v_post.id,
    'title', v_post.title,
    'club', (select c.name from public.clubs c where c.id = v_post.club_id),
    'tokens', coalesce((
      select jsonb_agg(t.token order by t.token)
      from public.push_tokens t
      join public.club_follows f on f.student_id = t.user_id and f.club_id = v_post.club_id
      join public.user_profiles p on p.id = t.user_id
      where p.status = 'active' and p.role = 'student' and p.university_id = v_post.university_id
    ), '[]'::jsonb)
  );
end $$;

-- Drops tokens that Expo reports as no longer registered (the app was removed, for one).
create function public.forget_push_tokens(p_tokens text[]) returns int
language sql security definer set search_path = '' as $$
  with gone as (delete from public.push_tokens where token = any (p_tokens) returning 1)
  select count(*)::int from gone;
$$;


-- ─── Grants and row-level security ────────────────────────────────────────────

alter table app.club_post_pushes enable row level security;
revoke all on app.club_post_pushes from public;

alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;
grant select, delete on public.push_tokens to authenticated;
create policy "People see their own devices"
  on public.push_tokens for select to authenticated
  using (user_id = app.uid());
create policy "People remove their own devices"
  on public.push_tokens for delete to authenticated
  using (user_id = app.uid());

revoke all on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
revoke all on function public.unregister_push_token(text) from public, anon;
grant execute on function public.unregister_push_token(text) to authenticated;

revoke all on function public.claim_club_post_push(uuid) from public, anon, authenticated;
grant execute on function public.claim_club_post_push(uuid) to service_role;
revoke all on function public.forget_push_tokens(text[]) from public, anon, authenticated;
grant execute on function public.forget_push_tokens(text[]) to service_role;
