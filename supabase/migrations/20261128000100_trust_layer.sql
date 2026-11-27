-- Unify · trust layer (milestone 2)
--
-- Club and administration accounts are never self-service. Anyone can apply, signed in or
-- not. An admin of that university (or the owner) reviews the application. Approval creates
-- an invitation for the applicant's email, and when that person signs in,
-- ensure_my_profile() turns the invitation into their role. Admins invite psychologists
-- directly. Every step writes to the audit trail.

-- ─── Clubs ────────────────────────────────────────────────────────────────────

create table public.clubs (
  id             uuid primary key default gen_random_uuid(),
  university_id  uuid not null references public.universities (id),
  name           text not null check (length(btrim(name)) between 2 and 120),
  description    text check (description is null or length(description) <= 2000),
  clerk_org_id   text unique,  -- Clerk Organization, created when the club account first signs in
  status         text not null default 'active' check (status in ('active', 'suspended')),
  created_at     timestamptz not null default now()
);
create unique index clubs_university_name_idx on public.clubs (university_id, lower(name));

alter table public.user_profiles
  add column club_id uuid references public.clubs (id);

-- ─── Applications ─────────────────────────────────────────────────────────────

create type public.application_kind as enum ('club', 'admin');
create type public.application_status as enum ('pending', 'needs_info', 'approved', 'rejected');

create table public.account_applications (
  id                 uuid primary key default gen_random_uuid(),
  kind               public.application_kind not null,
  university_id      uuid not null references public.universities (id),
  -- The club's name, or the administration office (e.g. "Student affairs").
  organization_name  text not null check (length(btrim(organization_name)) between 2 and 120),
  contact_name       text not null check (length(btrim(contact_name)) between 2 and 120),
  contact_email      text not null
                     check (contact_email = lower(contact_email)
                            and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
                            and length(contact_email) <= 254),
  role_title         text check (role_title is null or length(role_title) <= 120),
  description        text not null check (length(btrim(description)) between 20 and 2000),
  proof              text check (proof is null or length(proof) <= 2000),
  proof_url          text check (proof_url is null or (proof_url ~ '^https?://' and length(proof_url) <= 500)),
  status             public.application_status not null default 'pending',
  reviewer_id        text,
  reviewer_note      text check (reviewer_note is null or length(reviewer_note) <= 2000),
  submitted_by       text,  -- Clerk user ID when the applicant was signed in
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  decided_at         timestamptz
);
create index account_applications_queue_idx
  on public.account_applications (university_id, status, created_at desc);
create index account_applications_email_idx on public.account_applications (contact_email);

create trigger account_applications_touch
  before update on public.account_applications
  for each row execute function app.touch_updated_at();

-- ─── Invitations ──────────────────────────────────────────────────────────────

create table public.account_invitations (
  id                   uuid primary key default gen_random_uuid(),
  application_id       uuid references public.account_applications (id),
  email                text not null check (email = lower(email)),
  role                 public.app_role not null check (role <> 'student'),
  university_id        uuid not null references public.universities (id),
  display_name         text check (display_name is null or length(display_name) <= 120),
  club_id              uuid references public.clubs (id),
  clerk_invitation_id  text,
  status               text not null default 'approved'
                       check (status in ('approved', 'sent', 'accepted', 'revoked')),
  invited_by           text,  -- null when created by a setup script (the owner)
  created_at           timestamptz not null default now(),
  sent_at              timestamptz,
  accepted_at          timestamptz,
  accepted_by          text
);
-- One open invitation per email address.
create unique index account_invitations_open_email_idx
  on public.account_invitations (email) where status in ('approved', 'sent');

-- ─── Helpers ──────────────────────────────────────────────────────────────────

-- May the caller decide things for this university? The owner, or one of its active admins.
create function app.can_manage(p_university uuid) returns boolean
language sql stable as $$
  select app.has_role('owner') or (app.has_role('admin') and app.my_university() = p_university)
$$;

revoke all on function app.can_manage(uuid) from public;
grant execute on function app.can_manage(uuid) to authenticated;

-- ─── API: applying ────────────────────────────────────────────────────────────

-- Public: anyone can apply. Administration applicants must use an official staff address of
-- the university (university_domains.kind = 'staff').
create function public.submit_application(
  p_kind              public.application_kind,
  p_university_id     uuid,
  p_organization_name text,
  p_contact_name      text,
  p_contact_email     text,
  p_role_title        text,
  p_description       text,
  p_proof             text default null,
  p_proof_url         text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_contact_email, '')));
  v_org   text := btrim(coalesce(p_organization_name, ''));
  v_id    uuid;
begin
  if not exists (select 1 from public.universities where id = p_university_id) then
    raise exception 'university_not_found' using errcode = 'P0001';
  end if;

  if p_kind = 'admin'
     and app.university_for_email(v_email, 'staff') is distinct from p_university_id then
    raise exception 'staff_email_required' using errcode = 'P0001';
  end if;

  if p_kind = 'club' and exists (
    select 1 from public.clubs where university_id = p_university_id and lower(name) = lower(v_org)
  ) then
    raise exception 'club_exists' using errcode = 'P0001';
  end if;

  -- Light spam protection: three open applications per email, one per organisation.
  if (select count(*) from public.account_applications
       where contact_email = v_email and status in ('pending', 'needs_info')) >= 3 then
    raise exception 'too_many_applications' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.account_applications
     where university_id = p_university_id and kind = p_kind
       and lower(btrim(organization_name)) = lower(v_org)
       and status in ('pending', 'needs_info')
  ) then
    raise exception 'duplicate_application' using errcode = 'P0001';
  end if;

  begin
    insert into public.account_applications (
      kind, university_id, organization_name, contact_name, contact_email,
      role_title, description, proof, proof_url, submitted_by)
    values (
      p_kind, p_university_id, v_org, btrim(coalesce(p_contact_name, '')), v_email,
      nullif(btrim(coalesce(p_role_title, '')), ''),
      btrim(coalesce(p_description, '')),
      nullif(btrim(coalesce(p_proof, '')), ''),
      nullif(btrim(coalesce(p_proof_url, '')), ''),
      app.uid())
    returning id into v_id;
  exception when check_violation then
    raise exception 'invalid_input' using errcode = 'P0001';
  end;

  perform app.audit('application.submitted', 'account_application', v_id::text, p_university_id,
                    jsonb_build_object('kind', p_kind, 'organization', v_org));
  return jsonb_build_object('id', v_id, 'status', 'pending');
end $$;

-- Public: an applicant checks their application with its reference and their email.
create function public.get_application_status(p_id uuid, p_email text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'status', a.status,
    'kind', a.kind,
    'organization_name', a.organization_name,
    'note', case when a.status in ('needs_info', 'rejected') then a.reviewer_note end,
    'updated_at', a.updated_at)
  from public.account_applications a
  where a.id = p_id and a.contact_email = lower(btrim(p_email))
$$;

-- ─── API: reviewing ───────────────────────────────────────────────────────────

-- Approve, decline, or ask for more information. Declining or asking needs a note, which
-- the applicant can read. Approving a club creates the club; approving any application
-- creates an invitation for the applicant's email.
create function public.review_application(
  p_id       uuid,
  p_decision public.application_status,
  p_note     text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_app        public.account_applications;
  v_note       text := nullif(btrim(coalesce(p_note, '')), '');
  v_club       uuid;
  v_invitation uuid;
  v_role       public.app_role;
begin
  if p_decision not in ('approved', 'rejected', 'needs_info') then
    raise exception 'invalid_decision' using errcode = 'P0001';
  end if;

  select * into v_app from public.account_applications where id = p_id for update;
  if not found then
    raise exception 'application_not_found' using errcode = 'P0001';
  end if;
  if not app.can_manage(v_app.university_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if v_app.status in ('approved', 'rejected') then
    raise exception 'already_decided' using errcode = 'P0001';
  end if;
  if p_decision in ('rejected', 'needs_info') and v_note is null then
    raise exception 'note_required' using errcode = 'P0001';
  end if;

  if p_decision = 'approved' then
    if exists (select 1 from public.account_invitations
                where email = v_app.contact_email and status in ('approved', 'sent')) then
      raise exception 'invitation_exists' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.user_profiles where lower(email) = v_app.contact_email) then
      raise exception 'email_has_account' using errcode = 'P0001';
    end if;
    if v_app.kind = 'club' then
      if exists (select 1 from public.clubs
                  where university_id = v_app.university_id
                    and lower(name) = lower(v_app.organization_name)) then
        raise exception 'club_exists' using errcode = 'P0001';
      end if;
      insert into public.clubs (university_id, name, description)
      values (v_app.university_id, v_app.organization_name, v_app.description)
      returning id into v_club;
      perform app.audit('club.created', 'club', v_club::text, v_app.university_id,
                        jsonb_build_object('name', v_app.organization_name));
    end if;

    v_role := case v_app.kind when 'club' then 'club'::public.app_role else 'admin'::public.app_role end;
    insert into public.account_invitations (
      application_id, email, role, university_id, display_name, club_id, invited_by)
    values (
      p_id, v_app.contact_email, v_role, v_app.university_id,
      case when v_app.kind = 'club' then v_app.organization_name else v_app.contact_name end,
      v_club, app.uid())
    returning id into v_invitation;
    perform app.audit('invitation.created', 'account_invitation', v_invitation::text,
                      v_app.university_id,
                      jsonb_build_object('role', v_role, 'email', v_app.contact_email));
  end if;

  update public.account_applications
     set status = p_decision,
         reviewer_id = app.uid(),
         reviewer_note = v_note,
         decided_at = case when p_decision in ('approved', 'rejected') then now() end
   where id = p_id;

  perform app.audit('application.' || p_decision::text, 'account_application', p_id::text,
                    v_app.university_id, jsonb_build_object('note', v_note));

  return jsonb_build_object('status', p_decision, 'invitation_id', v_invitation, 'club_id', v_club);
end $$;

-- Admins invite psychologists directly: the university provides them, nobody applies.
create function public.invite_psychologist(p_email text, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_email      text := lower(btrim(coalesce(p_email, '')));
  v_university uuid := app.my_university();
  v_invitation uuid;
begin
  if not app.has_role('admin') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.user_profiles where lower(email) = v_email) then
    raise exception 'email_has_account' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.account_invitations
              where email = v_email and status in ('approved', 'sent')) then
    raise exception 'invitation_exists' using errcode = 'P0001';
  end if;

  insert into public.account_invitations (email, role, university_id, display_name, invited_by)
  values (v_email, 'psychologist', v_university, nullif(btrim(coalesce(p_name, '')), ''), app.uid())
  returning id into v_invitation;

  perform app.audit('invitation.created', 'account_invitation', v_invitation::text, v_university,
                    jsonb_build_object('role', 'psychologist', 'email', v_email));
  return jsonb_build_object('invitation_id', v_invitation);
end $$;

-- Withdraw an invitation that hasn't been used yet.
create function public.revoke_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_inv public.account_invitations;
begin
  select * into v_inv from public.account_invitations where id = p_id for update;
  if not found or not app.can_manage(v_inv.university_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if v_inv.status not in ('approved', 'sent') then
    raise exception 'invitation_closed' using errcode = 'P0001';
  end if;
  update public.account_invitations set status = 'revoked' where id = p_id;
  perform app.audit('invitation.revoked', 'account_invitation', p_id::text, v_inv.university_id,
                    jsonb_build_object('email', v_inv.email));
end $$;

-- Called by the send-invitation Edge Function, as the reviewing admin, after Clerk accepted
-- the invitation email. Returns nothing; the audit trail records who sent it.
create function public.mark_invitation_sent(p_id uuid, p_clerk_invitation_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_inv public.account_invitations;
begin
  select * into v_inv from public.account_invitations where id = p_id for update;
  if not found or not app.can_manage(v_inv.university_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if v_inv.status not in ('approved', 'sent') then
    raise exception 'invitation_closed' using errcode = 'P0001';
  end if;
  update public.account_invitations
     set status = 'sent', sent_at = now(), clerk_invitation_id = p_clerk_invitation_id
   where id = p_id;
  perform app.audit('invitation.sent', 'account_invitation', p_id::text, v_inv.university_id,
                    jsonb_build_object('email', v_inv.email));
end $$;

-- ─── Profile bootstrap, now with invitations ──────────────────────────────────

-- On first sign-in: an open invitation for this email wins (club, admin, psychologist,
-- owner); otherwise a student profile, if the email domain is on a student allowlist.
create or replace function public.ensure_my_profile() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid        text := app.uid();
  v_email      text := lower(nullif(auth.jwt() ->> 'email', ''));
  v_university uuid;
  v_profile    public.user_profiles;
  v_inv        public.account_invitations;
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

    select * into v_inv from public.account_invitations
     where email = v_email and status in ('approved', 'sent')
     order by created_at desc
     limit 1
     for update;

    if found then
      insert into public.user_profiles (id, university_id, role, status, email, real_name, club_id)
      values (v_uid, v_inv.university_id, v_inv.role, 'active', v_email, v_inv.display_name, v_inv.club_id)
      returning * into v_profile;
      update public.account_invitations
         set status = 'accepted', accepted_at = now(), accepted_by = v_uid
       where id = v_inv.id;
      perform app.audit('invitation.accepted', 'user_profile', v_uid, v_inv.university_id,
                        jsonb_build_object('role', v_inv.role, 'invitation', v_inv.id));
    else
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
      'university', jsonb_build_object('id', u.id, 'name', u.name, 'short_name', u.short_name),
      'club', case when c.id is null then null
                   else jsonb_build_object('id', c.id, 'name', c.name) end
    )
    from public.universities u
    left join public.clubs c on c.id = v_profile.club_id
    where u.id = v_profile.university_id
  );
end $$;

-- ─── Grants ───────────────────────────────────────────────────────────────────

revoke all on function public.submit_application(public.application_kind, uuid, text, text, text, text, text, text, text) from public;
grant execute on function public.submit_application(public.application_kind, uuid, text, text, text, text, text, text, text) to anon, authenticated;
revoke all on function public.get_application_status(uuid, text) from public;
grant execute on function public.get_application_status(uuid, text) to anon, authenticated;
revoke all on function public.review_application(uuid, public.application_status, text) from public, anon;
grant execute on function public.review_application(uuid, public.application_status, text) to authenticated;
revoke all on function public.invite_psychologist(text, text) from public, anon;
grant execute on function public.invite_psychologist(text, text) to authenticated;
revoke all on function public.revoke_invitation(uuid) from public, anon;
grant execute on function public.revoke_invitation(uuid) to authenticated;
revoke all on function public.mark_invitation_sent(uuid, text) from public, anon;
grant execute on function public.mark_invitation_sent(uuid, text) to authenticated;

-- ─── Row-level security ───────────────────────────────────────────────────────

alter table public.clubs enable row level security;
alter table public.account_applications enable row level security;
alter table public.account_invitations enable row level security;

revoke insert, update, delete, truncate on public.clubs from anon, authenticated;
revoke all on public.account_applications from anon;
revoke insert, update, delete, truncate on public.account_applications from authenticated;
revoke all on public.account_invitations from anon;
revoke insert, update, delete, truncate on public.account_invitations from authenticated;

create policy "Members of a university read its active clubs"
  on public.clubs for select to authenticated
  using ((status = 'active' and university_id = app.my_university()) or app.can_manage(university_id));

create policy "Admins and the owner read applications they can decide"
  on public.account_applications for select to authenticated
  using (app.can_manage(university_id));

create policy "Admins and the owner read invitations they manage"
  on public.account_invitations for select to authenticated
  using (app.can_manage(university_id));

-- ─── For the send-invitation Edge Function ────────────────────────────────────

-- The details needed to email an invitation, if the caller may manage it. The Edge Function
-- calls this as the signed-in admin, so permission checks stay in Postgres.
create function public.invitation_for_sending(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_inv public.account_invitations;
begin
  select * into v_inv from public.account_invitations where id = p_id;
  if not found or not app.can_manage(v_inv.university_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if v_inv.status not in ('approved', 'sent') then
    raise exception 'invitation_closed' using errcode = 'P0001';
  end if;
  return jsonb_build_object(
    'id', v_inv.id,
    'email', v_inv.email,
    'role', v_inv.role,
    'display_name', v_inv.display_name,
    'university', (select name from public.universities where id = v_inv.university_id));
end $$;

revoke all on function public.invitation_for_sending(uuid) from public, anon;
grant execute on function public.invitation_for_sending(uuid) to authenticated;
