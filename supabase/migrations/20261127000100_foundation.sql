-- Unify · foundation
--
-- Universities, the student email-domain allowlist, user profiles (one role each), the
-- append-only audit trail, and the helpers every later RLS policy uses.
--
-- Identity comes from Clerk. Supabase verifies the Clerk session token (Supabase "third-party
-- auth"), so auth.jwt() ->> 'sub' is the Clerk user ID. The token also carries an "email"
-- claim, added in the Clerk dashboard (docs/SETUP.md, step 2).
--
-- Rule of thumb for later migrations: enable RLS on every table, grant the API roles only
-- what a policy needs, and do privileged writes through security-definer functions that
-- call app.audit(). gen_random_uuid() is built into Postgres 13+, no extension needed.


-- Private helpers. The API only exposes "public", so nothing here is callable over REST.
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to anon, authenticated;

create type public.app_role as enum ('student', 'club', 'admin', 'psychologist', 'owner');
create type public.account_status as enum ('active', 'pending', 'suspended', 'revoked');

-- ─── Universities and their email domains ──────────────────────────────────────

create table public.universities (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  name        text not null check (length(name) between 2 and 200),
  short_name  text check (short_name is null or length(short_name) <= 40),
  created_at  timestamptz not null default now()
);

create table public.university_domains (
  domain         text primary key
                 check (domain = lower(domain)
                        and domain ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'),
  university_id  uuid not null references public.universities (id) on delete cascade,
  -- student: self-signup allowed. staff: official addresses eligible for admin invitations.
  kind           text not null default 'student' check (kind in ('student', 'staff')),
  created_at     timestamptz not null default now()
);
create index university_domains_university_idx on public.university_domains (university_id);

-- ─── Profiles ─────────────────────────────────────────────────────────────────

create table public.user_profiles (
  id             text primary key check (id <> ''),  -- Clerk user ID (JWT "sub")
  university_id  uuid not null references public.universities (id),
  role           public.app_role not null default 'student',
  status         public.account_status not null default 'active',
  email          text not null,
  real_name      text check (real_name is null or length(real_name) <= 120),
  alias          text check (alias is null or length(alias) between 2 and 40),
  use_alias      boolean not null default false,
  club_org_id    text,  -- Clerk Organization ID for club accounts (milestone 2)
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index user_profiles_university_role_idx on public.user_profiles (university_id, role);
create index user_profiles_email_idx on public.user_profiles (lower(email));

-- ─── Audit trail (append-only) ────────────────────────────────────────────────

create table public.audit_events (
  id             bigint generated always as identity primary key,
  occurred_at    timestamptz not null default now(),
  actor_id       text,             -- Clerk user ID; null for system and seed actions
  actor_role     public.app_role,
  action         text not null check (action ~ '^[a-z_]+(\.[a-z_]+)+$'),  -- e.g. profile.self_registered
  target_type    text,
  target_id      text,
  university_id  uuid references public.universities (id),
  details        jsonb not null default '{}'::jsonb
);
create index audit_events_university_time_idx on public.audit_events (university_id, occurred_at desc);
create index audit_events_target_idx on public.audit_events (target_type, target_id);

create function app.forbid_audit_changes() returns trigger
language plpgsql as $$
begin
  raise exception 'audit_events is append-only' using errcode = '42501';
end $$;

-- Even the service role cannot rewrite history.
create trigger audit_events_append_only
  before update or delete on public.audit_events
  for each row execute function app.forbid_audit_changes();
create trigger audit_events_no_truncate
  before truncate on public.audit_events
  for each statement execute function app.forbid_audit_changes();

-- ─── Helpers ──────────────────────────────────────────────────────────────────

-- The caller's Clerk user ID, or null when signed out.
create function app.uid() returns text
language sql stable as $$
  select nullif(auth.jwt() ->> 'sub', '')
$$;

-- The caller's role and university, only while their account is active.
create function app.my_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.user_profiles p where p.id = app.uid() and p.status = 'active'
$$;

create function app.my_university() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.university_id from public.user_profiles p where p.id = app.uid() and p.status = 'active'
$$;

create function app.has_role(variadic roles public.app_role[]) returns boolean
language sql stable as $$
  select coalesce(app.my_role() = any (roles), false)
$$;

-- The university whose allowlist covers an email: exact domain, or a subdomain of it.
create function app.university_for_email(p_email text, p_kind text default 'student') returns uuid
language sql stable security definer set search_path = '' as $$
  select d.university_id
  from public.university_domains d
  where d.kind = p_kind
    and (split_part(lower(p_email), '@', 2) = d.domain
         or split_part(lower(p_email), '@', 2) like '%.' || d.domain)
  order by length(d.domain) desc
  limit 1
$$;

-- Appends one audit event attributed to the caller. Only security-definer code calls it.
create function app.audit(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_university uuid,
  p_details jsonb default '{}'::jsonb
) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_events (actor_id, actor_role, action, target_type, target_id, university_id, details)
  values (app.uid(), app.my_role(), p_action, p_target_type, p_target_id, p_university,
          coalesce(p_details, '{}'::jsonb))
$$;

create function app.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger user_profiles_touch
  before update on public.user_profiles
  for each row execute function app.touch_updated_at();

revoke all on all functions in schema app from public;
grant execute on function app.uid(), app.my_role(), app.my_university(),
  app.has_role(public.app_role[]) to anon, authenticated;

-- ─── API: profile bootstrap ───────────────────────────────────────────────────

-- Returns the caller's profile. On first sign-in it creates a student profile, but only when
-- the email domain is on a university's student allowlist. Club, admin and psychologist
-- accounts are never self-service: milestone 2 adds invitation claiming here.
create function public.ensure_my_profile() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid        text := app.uid();
  v_email      text := lower(nullif(auth.jwt() ->> 'email', ''));
  v_university uuid;
  v_profile    public.user_profiles;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select * into v_profile from public.user_profiles where id = v_uid;

  if not found then
    if v_email is null then
      raise exception 'email_claim_missing' using errcode = 'P0001',
        hint = 'Add "email": "{{user.primary_email_address}}" to the Clerk session token.';
    end if;

    v_university := app.university_for_email(v_email, 'student');
    if v_university is null then
      raise exception 'email_domain_not_allowed' using errcode = 'P0001';
    end if;

    insert into public.user_profiles (id, university_id, role, status, email)
    values (v_uid, v_university, 'student', 'active', v_email)
    returning * into v_profile;

    perform app.audit('profile.self_registered', 'user_profile', v_uid, v_university,
                      jsonb_build_object('role', 'student'));
  end if;

  return (
    select jsonb_build_object(
      'id', v_profile.id,
      'role', v_profile.role,
      'status', v_profile.status,
      'email', v_profile.email,
      'real_name', v_profile.real_name,
      'alias', v_profile.alias,
      'use_alias', v_profile.use_alias,
      'university', jsonb_build_object('id', u.id, 'name', u.name, 'short_name', u.short_name)
    )
    from public.universities u
    where u.id = v_profile.university_id
  );
end $$;

-- Student domains accepted for self-signup (public, for instant feedback on the sign-up form).
create function public.list_student_domains()
returns table (domain text, university_name text)
language sql stable security definer set search_path = '' as $$
  select d.domain, u.name
  from public.university_domains d
  join public.universities u on u.id = d.university_id
  where d.kind = 'student'
  order by d.domain
$$;

revoke all on function public.ensure_my_profile() from public, anon;
grant execute on function public.ensure_my_profile() to authenticated;
revoke all on function public.list_student_domains() from public;
grant execute on function public.list_student_domains() to anon, authenticated;

-- ─── Row-level security ───────────────────────────────────────────────────────

alter table public.universities enable row level security;
alter table public.university_domains enable row level security;
alter table public.user_profiles enable row level security;
alter table public.audit_events enable row level security;

-- Universities: a public directory. Writes go through owner functions (milestone 2).
revoke insert, update, delete, truncate on public.universities from anon, authenticated;
create policy "Anyone can read the university directory"
  on public.universities for select to anon, authenticated
  using (true);

-- Domains: no direct access. Read them through list_student_domains().
revoke all on public.university_domains from anon, authenticated;

-- Profiles: people read their own; admins read their university's; the owner reads all.
-- Profiles hold no health data, and never will.
revoke insert, update, delete, truncate on public.user_profiles from anon, authenticated;
grant update (real_name, alias, use_alias) on public.user_profiles to authenticated;

create policy "People read their own profile"
  on public.user_profiles for select to authenticated
  using (id = app.uid());
create policy "Admins read profiles in their university"
  on public.user_profiles for select to authenticated
  using (app.has_role('admin') and university_id = app.my_university());
create policy "The owner reads every profile"
  on public.user_profiles for select to authenticated
  using (app.has_role('owner'));
create policy "Active people edit their own display name and alias"
  on public.user_profiles for update to authenticated
  using (id = app.uid() and app.my_role() is not null)
  with check (id = app.uid());

-- Audit trail: viewable for transparency, never writable through the API.
revoke insert, update, delete, truncate on public.audit_events from anon, authenticated;

create policy "The owner reads the whole trail"
  on public.audit_events for select to authenticated
  using (app.has_role('owner'));
create policy "Admins read their university's trail"
  on public.audit_events for select to authenticated
  using (app.has_role('admin') and university_id = app.my_university());
create policy "People read events about themselves"
  on public.audit_events for select to authenticated
  using (target_type = 'user_profile' and target_id = app.uid());
