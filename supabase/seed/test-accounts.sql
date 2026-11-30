-- Unify · four test accounts at the demo university: student, club, admin, psychologist
--
-- For trying every kind of account on a Clerk *development* instance. Run it in the Supabase SQL
-- editor after supabase/seed/demo.sql (the accounts belong to Demo University, so they see its
-- news, clubs, campus posts and, for the psychologist, the students who had a hard week).
-- Safe to run more than once.
--
-- Then sign up in the app ("Create an account" → Student) with each address below, any password
-- of 15 characters or more, and the code 424242: Clerk development instances accept that code for
-- addresses containing "+clerk_test" and send no email. example.org is the demo university's
-- student domain, so the normal sign-up form takes all four; the invitations made here turn three
-- of them into a club, an admin and a psychologist at their first sign-in.
--
--   unify.student+clerk_test@example.org        student
--   unify.club+clerk_test@example.org           club account of "Test Club"
--   unify.admin+clerk_test@example.org          admin (sets up two-step sign-in first)
--   unify.psychologist+clerk_test@example.org   psychologist
--
-- Never run this on a production instance: anyone who knows these addresses could claim them.

do $$
declare
  uni    constant uuid := '00000000-0000-4000-8000-00000000d0d0';
  v_club uuid;
  v_row  record;
  v_id   uuid;
begin
  if not exists (select 1 from public.universities where id = uni) then
    raise exception 'Run supabase/seed/demo.sql first: the test accounts belong to Demo University.';
  end if;

  insert into public.clubs (university_id, name, description)
  values (uni, 'Test Club', 'A club account for trying Unify: post news and see who follows.')
  on conflict do nothing;
  select id into v_club from public.clubs where university_id = uni and lower(name) = 'test club';

  for v_row in
    select * from (values
      ('unify.club+clerk_test@example.org', 'club', 'Test Club'),
      ('unify.admin+clerk_test@example.org', 'admin', 'Test Admin'),
      ('unify.psychologist+clerk_test@example.org', 'psychologist', 'Dr. Test Psychologist')
    ) as t(email, role, display_name)
  loop
    continue when exists (select 1 from public.user_profiles where email = v_row.email)
               or exists (select 1 from public.account_invitations
                           where email = v_row.email and status in ('approved', 'sent'));
    insert into public.account_invitations (email, role, university_id, display_name, club_id, status)
    values (v_row.email, v_row.role::public.app_role, uni, v_row.display_name,
            case when v_row.role = 'club' then v_club end, 'approved')
    returning id into v_id;
    insert into public.audit_events (action, target_type, target_id, university_id, details)
    values ('invitation.created', 'account_invitation', v_id::text, uni,
            jsonb_build_object('role', v_row.role, 'email', v_row.email, 'by', 'test-accounts seed'));
  end loop;
end $$;

select i.email, i.role::text as role, i.status,
       coalesce(p.role::text, 'not signed up yet') as account
from public.account_invitations i
left join public.user_profiles p on p.email = i.email
where i.email like 'unify.%+clerk_test@example.org'
order by i.role;
