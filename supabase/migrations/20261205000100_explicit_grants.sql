-- Unify · explicit grants for the Data API
--
-- Supabase no longer gives the API roles access to new things in the public schema by itself:
-- projects created since 30 May 2026 (and every project's new tables since 30 October 2026) get
-- no automatic grants for anon, authenticated and service_role. The migrations before this one
-- were written for the old defaults, where every new table and function was open to those roles
-- until a migration revoked something. On a new project they would leave the app, the seed
-- scripts and the Edge Functions with "permission denied" everywhere.
--
-- This migration states, explicitly, exactly the access the old defaults left after the earlier
-- migrations' revokes, so old and new projects end up the same (supabase/tests/grants.test.mjs
-- checks it). On an older project it changes nothing. Grants only open a table to a role; Row
-- Level Security still decides which rows each person sees, and the health tables stay closed
-- to everyone but their own functions.
--
-- From here on, every migration grants what its new tables and functions need (HANDOFF.md,
-- Gotchas). The tests run with the new defaults, so a missing grant fails them.

grant usage on schema public to anon, authenticated, service_role;

-- ─── Tables: signed-out visitors (RLS shows them only what their policies allow) ──
grant select on
  public.audit_events,
  public.clubs,
  public.universities,
  public.user_profiles
to anon;

-- ─── Tables: signed-in people ─────────────────────────────────────────────────
grant select on
  public.account_applications,
  public.account_invitations,
  public.announcements,
  public.audit_events,
  public.clubs,
  public.health_checkins,
  public.health_consent,
  public.study_group_members,
  public.universities,
  public.user_profiles
to authenticated;
grant select, insert, delete on
  public.club_follows,
  public.lost_items,
  public.maintenance_reports,
  public.resource_folders,
  public.resources,
  public.study_groups
to authenticated;
grant select, insert, update on public.pomodoro_prefs to authenticated;
grant select, delete on public.push_tokens to authenticated;

-- ─── Tables: server code with the secret key (seed scripts, Edge Functions) ────
grant select, insert, update, delete on
  public.account_applications,
  public.account_invitations,
  public.announcements,
  public.app_settings,
  public.audit_events,
  public.burnout_thresholds,
  public.care_events,
  public.care_outreach,
  public.care_settings,
  public.care_slots,
  public.club_follows,
  public.clubs,
  public.health_checkins,
  public.health_consent,
  public.lost_items,
  public.maintenance_reports,
  public.pomodoro_prefs,
  public.psych_flags,
  public.push_tokens,
  public.resource_folders,
  public.resources,
  public.study_group_members,
  public.study_groups,
  public.universities,
  public.university_domains,
  public.user_profiles
to service_role;

-- ─── Columns people may change on their own rows ──────────────────────────────
grant update (title, description, place, contact, status, resolved_at, photo_path) on
  public.lost_items
to authenticated;
grant update (name, subject, visibility) on public.resource_folders to authenticated;
grant update (subject, title, description, meets, mode, capacity, contact) on
  public.study_groups
to authenticated;
grant update (real_name, alias, use_alias) on public.user_profiles to authenticated;

-- ─── Functions (the RPCs and the helpers RLS policies call) ────────────────────
grant execute on function
  app.can_manage(uuid),
  app.can_read_folder(uuid),
  app.can_see_lost_photo(text),
  app.my_club(),
  app.owns_folder(uuid),
  app.owns_lost_item(uuid)
to authenticated;
grant execute on function
  app.has_role(public.app_role[]),
  app.my_role(),
  app.my_university(),
  app.uid()
to anon, authenticated;
grant execute on function
  app.second_factor_ok(),
  public.get_application_status(uuid,text),
  public.list_student_domains(),
  public.submit_application(public.application_kind,uuid,text,text,text,text,text,text,text)
to anon, authenticated, service_role;
grant execute on function
  public.add_university_domain(uuid,text,text),
  public.cancel_care_booking(uuid,text),
  public.care_appointments(),
  public.care_flag(uuid),
  public.care_flags(boolean),
  public.close_care_flag(uuid,text,text),
  public.create_announcement(text,text,text,text,timestamp with time zone,timestamp with time zone,text,boolean,text),
  public.create_university(text,text,text),
  public.delete_announcement(uuid),
  public.delete_my_health_data(),
  public.ensure_my_profile(),
  public.get_care_settings(),
  public.invitation_for_sending(uuid),
  public.invite_psychologist(text,text),
  public.join_study_group(uuid),
  public.leave_study_group(uuid),
  public.list_clubs(),
  public.list_study_groups(),
  public.list_universities_with_domains(),
  public.mark_invitation_sent(uuid,text),
  public.moderate_announcement(uuid,boolean,text),
  public.my_health_sharing(),
  public.register_push_token(text,text),
  public.remove_lost_item(uuid,text),
  public.remove_lost_item_photo(uuid,text),
  public.remove_resource_folder(uuid,text),
  public.remove_university_domain(text),
  public.respond_to_care_outreach(uuid,uuid,text),
  public.review_application(uuid,public.application_status,text),
  public.revoke_invitation(uuid),
  public.save_care_note(uuid,text),
  public.save_checkin(date,integer,integer,integer),
  public.send_care_outreach(uuid,text,jsonb),
  public.set_account_status(text,public.account_status,text),
  public.set_health_sharing(boolean,text,integer,text),
  public.take_care_flag(uuid),
  public.unregister_push_token(text),
  public.update_announcement(uuid,text,text,text,text,timestamp with time zone,timestamp with time zone,text,boolean,text),
  public.update_burnout_thresholds(integer,boolean,integer,integer,boolean,integer,integer,boolean,integer,integer,integer),
  public.update_care_service(text,text,text,text,text),
  public.update_my_club(text),
  public.update_report_status(uuid,text,text),
  public.withdraw_care_outreach(uuid)
to authenticated, service_role;
grant execute on function
  public.claim_club_post_push(uuid),
  public.forget_push_tokens(text[])
to service_role;
