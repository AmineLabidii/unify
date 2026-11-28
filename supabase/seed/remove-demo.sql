-- Unify · remove the demo data created by supabase/seed/demo.sql
--
-- Deletes the seeded people (ids starting with seed_demo_), their clubs, posts, campus posts,
-- study groups, check-ins and care cases, including anything real accounts did with them
-- (follows, group memberships, messages to seeded students). The demo university itself goes
-- too, unless real accounts have joined it since; then it stays, with their own data.
-- Safe to run more than once.

do $$
declare
  uni constant uuid := '00000000-0000-4000-8000-00000000d0d0';
begin
  if not exists (select 1 from public.universities where id = uni) then
    raise notice 'No demo data to remove.';
    return;
  end if;

  -- The care trail is append-only for everyone else; pause that rule for the seeded students only.
  alter table public.care_events disable trigger care_events_append_only;
  delete from public.care_events where student_id like 'seed\_demo\_%';
  alter table public.care_events enable trigger care_events_append_only;
  delete from public.psych_flags where student_id like 'seed\_demo\_%';  -- messages and times go with them

  delete from public.announcements where author_id like 'seed\_demo\_%';
  delete from public.lost_items where reporter_id like 'seed\_demo\_%';
  delete from public.maintenance_reports where reporter_id like 'seed\_demo\_%';
  delete from public.study_groups where creator_id like 'seed\_demo\_%';  -- members go with them
  delete from public.clubs where id in (
    '00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-00000000c002',
    '00000000-0000-4000-8000-00000000c003', '00000000-0000-4000-8000-00000000c004');  -- follows go with them
  delete from public.user_profiles where id like 'seed\_demo\_%';  -- check-ins, consent, memberships go with them

  if exists (select 1 from public.user_profiles where university_id = uni) then
    raise notice 'Demo content removed. The demo university stays: real accounts have joined it.';
  else
    delete from public.clubs where university_id = uni;
    delete from public.universities where id = uni;  -- domains, rule and service details go with it
    raise notice 'Demo university and its content removed.';
  end if;
end $$;
