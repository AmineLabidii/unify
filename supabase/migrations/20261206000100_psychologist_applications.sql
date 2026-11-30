-- Unify · psychologists can apply for an account too (the owner, 2026-11-30)
--
-- Until now only an admin could invite a psychologist. The owner asked for "Psychologist" next to
-- student, club and administration on the "Which account?" screen, so a psychologist can apply the
-- way clubs and administration do, and the university's admins (or the owner) still decide.
-- Inviting a psychologist from the admin console works as before.
--
-- A psychologist's application differs from the others in four ways:
--   - any email address is fine: counsellors often work for a partner centre, not the university;
--   - their credentials are required (professional registration, diploma), in `proof`, because
--     an approved psychologist sees the students who choose to share with the care team;
--   - duplicates are found by email, not by centre name, since several psychologists can work
--     for the same centre;
--   - approving it creates a psychologist invitation in the applicant's name.
-- The application's `organization_name` holds their centre or practice.

alter type public.application_kind add value if not exists 'psychologist';

create or replace function public.submit_application(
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

  if p_kind = 'psychologist' and length(btrim(coalesce(p_proof, ''))) < 10 then
    raise exception 'credentials_required' using errcode = 'P0001';
  end if;

  -- Light spam protection: three open applications per email, one per organisation (one per
  -- person for psychologists, who can share a centre).
  if (select count(*) from public.account_applications
       where contact_email = v_email and status in ('pending', 'needs_info')) >= 3 then
    raise exception 'too_many_applications' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.account_applications
     where university_id = p_university_id and kind = p_kind
       and status in ('pending', 'needs_info')
       and case when p_kind = 'psychologist'
                then contact_email = v_email
                else lower(btrim(organization_name)) = lower(v_org) end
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

create or replace function public.review_application(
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

    v_role := case v_app.kind::text
                when 'club' then 'club'::public.app_role
                when 'psychologist' then 'psychologist'::public.app_role
                else 'admin'::public.app_role
              end;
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
