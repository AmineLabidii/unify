-- The owner runs the app; a university's administration posts and fixes.
--
-- Decided by the owner on 2026-12-01: "the admin is us (or future admins), their role is to
-- manage the app and accept administration and club accounts. The administration is the
-- university's administration: they have an account like the clubs one, where they post."
--
-- So from here on:
--   * owner (the Unify team, one or more accounts): reviews every application (club,
--     administration, psychologist), sends and withdraws invitations, invites psychologists,
--     pauses and closes accounts, moderates posts, lost-and-found and shared folders, and reads
--     the audit trail, for every university.
--   * admin (shown as "Administration"; one or more accounts per university): posts the
--     administration's news and moves maintenance reports along, at its own university. Nothing
--     else: no applications, invitations, people, moderation or audit trail.
-- Health is untouched: neither role ever reads a health table (health.test.mjs sweeps it).
-- See docs/HANDOFF.md, decision 36.

-- ─── Decisions about accounts and moderation: the owner alone ─────────────────
-- Every caller of can_manage (review_application, the invitation functions, the clubs and
-- applications policies, moderate_announcement, remove_lost_item, remove_lost_item_photo,
-- remove_resource_folder, and the Storage rules for removals) follows. The parameter stays so
-- none of them change.
create or replace function app.can_manage(p_university uuid) returns boolean
language sql stable as $$
  select app.has_role('owner')
$$;

-- ─── People and the audit trail: the owner alone ──────────────────────────────
drop policy "Admins read profiles in their university" on public.user_profiles;
drop policy "Admins read their university's trail" on public.audit_events;

create or replace function public.set_account_status(
  p_user_id text,
  p_status  public.account_status,
  p_reason  text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_target public.user_profiles;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into v_target from public.user_profiles where id = p_user_id for update;
  if not found then
    raise exception 'account_not_found' using errcode = 'P0001';
  end if;
  if p_user_id = app.uid() then
    raise exception 'not_yourself' using errcode = 'P0001';
  end if;
  if v_target.role = 'owner' or not app.has_role('owner') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_status = 'pending' then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if v_target.status = 'revoked' then
    raise exception 'account_closed' using errcode = 'P0001';
  end if;
  if v_reason is null then
    raise exception 'note_required' using errcode = 'P0001';
  end if;

  update public.user_profiles set status = p_status where id = p_user_id;

  perform app.audit(
    case p_status when 'active' then 'account.reactivated'
                  when 'suspended' then 'account.suspended'
                  else 'account.closed' end,
    'user_profile', p_user_id, v_target.university_id,
    jsonb_build_object('reason', v_reason, 'role', v_target.role, 'email', v_target.email));
end $$;

-- ─── Inviting a psychologist directly: the owner, for a university they pick ──
drop function public.invite_psychologist(text, text);

create function public.invite_psychologist(p_email text, p_name text, p_university uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_email      text := lower(btrim(coalesce(p_email, '')));
  v_invitation uuid;
begin
  if not app.has_role('owner') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     or not exists (select 1 from public.universities where id = p_university) then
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
  values (v_email, 'psychologist', p_university, nullif(btrim(coalesce(p_name, '')), ''), app.uid())
  returning id into v_invitation;

  perform app.audit('invitation.created', 'account_invitation', v_invitation::text, p_university,
                    jsonb_build_object('role', 'psychologist', 'email', v_email));
  return jsonb_build_object('invitation_id', v_invitation);
end $$;

revoke all on function public.invite_psychologist(text, text, uuid) from public, anon;
grant execute on function public.invite_psychologist(text, text, uuid) to authenticated, service_role;

-- ─── Posts: the administration reads its own stream; the owner reads all ──────
-- Before, an admin read every post at the university, hidden ones too, to moderate. Now the
-- administration only needs its own stream (its hidden posts included, like a club's).
drop policy "Members read their university's published posts" on public.announcements;
create policy "Members read their university's published posts"
  on public.announcements for select to authenticated
  using (
    university_id = app.my_university()
    and (status = 'published'
         or author_id = app.uid()
         or (stream = 'admin' and app.has_role('admin'))
         or (stream = 'club' and club_id = app.my_club()))
  );

-- ─── Lost and found and shared folders: the owner moderates everywhere ────────
drop policy "Members read their university's board" on public.lost_items;
create policy "Members read their university's board"
  on public.lost_items for select to authenticated
  using (university_id = app.my_university() and (status = 'open' or reporter_id = app.uid()));
create policy "The owner reads every board"
  on public.lost_items for select to authenticated
  using (app.has_role('owner'));

-- A photo is visible to whoever can see its post. The owner reads every photo through the
-- Storage rule built on can_manage.
create or replace function app.can_see_lost_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lost_items i
    where i.photo_path = p_name
      and app.my_role() is not null
      and i.university_id = app.my_university()
      and (i.status = 'open' or i.reporter_id = app.uid())
  )
$$;

create policy "The owner reads every shared folder"
  on public.resource_folders for select to authenticated
  using (visibility = 'public' and app.has_role('owner'));
