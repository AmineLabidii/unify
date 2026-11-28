-- Unify · server-side two-step check for admins and the owner (milestone 5)
--
-- The brief: "Admin — … 2FA required". The console already refuses to open until two-step
-- sign-in is on, and Clerk then asks for a code at every sign-in. This adds the same rule in
-- the database, so a session that skipped the second factor gets no admin powers at all.
--
-- Clerk session tokens carry "fva": [minutes since the first factor, minutes since the second
-- factor], with -1 when that factor wasn't verified in this session. With the switch on,
-- app.my_role() returns null for an admin or owner whose token has no verified second factor,
-- which turns off every admin path at once (has_role, can_manage, the policies).
--
-- The switch starts OFF. Turn it on once a real admin token shows the claim (decode it at
-- jwt.io: "fva": [n, m] with m >= 0 after signing in with a code), in the SQL editor:
--   update public.app_settings set value = 'true' where key = 'require_admin_second_factor';

create table public.app_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);
comment on table public.app_settings is 'Switches set by the project owner in the SQL editor. No API access.';
alter table public.app_settings enable row level security;  -- and no policies: nobody reads or writes it through the API
revoke all on public.app_settings from anon, authenticated;

insert into public.app_settings (key, value) values ('require_admin_second_factor', 'false');

create function app.second_factor_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select not coalesce((select (s.value #>> '{}')::boolean from public.app_settings s
                       where s.key = 'require_admin_second_factor'), false)
      or coalesce((auth.jwt() -> 'fva' ->> 1)::int, -1) >= 0
$$;

-- Same as before, plus the two-step rule for staff who manage universities.
create or replace function app.my_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.user_profiles p
  where p.id = app.uid() and p.status = 'active'
    and (p.role not in ('admin', 'owner') or app.second_factor_ok())
$$;
