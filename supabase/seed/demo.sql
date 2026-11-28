-- Unify · demo data for a presentation or a test run (milestone 5)
--
-- Creates "Demo University" with realistic content so every screen has something to show:
-- administration news, four clubs with upcoming events, lost-and-found posts, maintenance
-- reports, study groups, and three students who share their check-ins (two of them meet the
-- rule, so a psychologist sees them by name). Everything is fictional.
--
-- Run it in the Supabase SQL editor (or psql) after the migrations. To start over, or to take
-- it out, run supabase/seed/remove-demo.sql first.
--
-- Who can sign in to the demo university: any address at example.org (students) or
-- staff.example.org (administration invitations). In a Clerk development instance, use
-- test addresses such as `amira+clerk_test@example.org`: no email is sent and the code is 424242.
-- Seeded people have ids starting with seed_demo_ and can't sign in.

do $$
declare
  uni constant uuid := '00000000-0000-4000-8000-00000000d0d0';
  robotics constant uuid := '00000000-0000-4000-8000-00000000c001';
  ieee constant uuid := '00000000-0000-4000-8000-00000000c002';
  theatre constant uuid := '00000000-0000-4000-8000-00000000c003';
  chess constant uuid := '00000000-0000-4000-8000-00000000c004';
  g_sql uuid;
  g_dp uuid;
  g_b2 uuid;
  d int;
begin
  if exists (select 1 from public.user_profiles where id like 'seed\_demo\_%') then
    raise exception 'The demo data is already there. Run supabase/seed/remove-demo.sql first to start over.';
  end if;

  -- The university and who can join it.
  insert into public.universities (id, slug, name, short_name)
  values (uni, 'demo', 'Demo University of Tunis', 'Demo')
  on conflict (id) do nothing;
  insert into public.university_domains (domain, university_id, kind) values
    ('example.org', uni, 'student'),
    ('staff.example.org', uni, 'staff')
  on conflict (domain) do nothing;

  -- People. Seeded accounts can't sign in: Clerk ids look like user_…, these don't.
  insert into public.user_profiles (id, university_id, role, email, real_name) values
    ('seed_demo_admin', uni, 'admin', 'office@staff.example.org', 'Student affairs office'),
    ('seed_demo_club_robotics', uni, 'club', 'robotics@example.org', 'Robotics Club'),
    ('seed_demo_club_ieee', uni, 'club', 'ieee@example.org', 'IEEE Student Branch'),
    ('seed_demo_club_theatre', uni, 'club', 'theatre@example.org', 'Theatre Club'),
    ('seed_demo_club_chess', uni, 'club', 'chess@example.org', 'Chess Club'),
    ('seed_demo_sami', uni, 'student', 'sami.trabelsi@example.org', 'Sami Trabelsi'),
    ('seed_demo_ines', uni, 'student', 'ines.mansouri@example.org', 'Ines Mansouri'),
    ('seed_demo_youssef', uni, 'student', 'youssef.gharbi@example.org', 'Youssef Gharbi'),
    ('seed_demo_mariem', uni, 'student', 'mariem.jlassi@example.org', 'Mariem Jlassi'),
    ('seed_demo_hedi', uni, 'student', 'hedi.bouazizi@example.org', 'Hedi Bouazizi'),
    ('seed_demo_nour', uni, 'student', 'nour.chaabane@example.org', 'Nour Chaabane');

  -- Clubs and who follows them.
  insert into public.clubs (id, university_id, name, description) values
    (robotics, uni, 'Robotics Club', 'We build robots, drones and small things that blink. Beginners welcome every Wednesday.'),
    (ieee, uni, 'IEEE Student Branch', 'Talks, workshops and the yearly IEEEXtreme night.'),
    (theatre, uni, 'Theatre Club', 'Rehearsals on Thursdays. Everyone is welcome, stage fright included.'),
    (chess, uni, 'Chess Club', 'Casual games every lunch break, tournaments once a term.');
  insert into public.club_follows (student_id, club_id) values
    ('seed_demo_sami', robotics), ('seed_demo_sami', ieee), ('seed_demo_ines', theatre),
    ('seed_demo_youssef', robotics), ('seed_demo_youssef', chess), ('seed_demo_mariem', ieee),
    ('seed_demo_hedi', chess), ('seed_demo_nour', theatre), ('seed_demo_nour', ieee);

  -- Administration news (one per flag) and club posts, most of them upcoming events.
  insert into public.announcements (university_id, stream, author_id, title, body, flag, created_at) values
    (uni, 'admin', 'seed_demo_admin', 'Exam timetable for the January session is out',
     'The timetable for every programme is on the notice boards and in the student portal. Check your rooms the day before: a few exams moved to Block C.',
     'important', now() - interval '1 day'),
    (uni, 'admin', 'seed_demo_admin', 'Scholarship applications close on Friday',
     'Merit and need-based scholarships for next year: bring your file to the student affairs office before Friday at 16:00.',
     'deadline', now() - interval '2 days'),
    (uni, 'admin', 'seed_demo_admin', 'Summer internships at Tunisian start-ups',
     'Twelve start-ups from the technology park are offering paid summer internships. Information session next Tuesday in Amphitheatre A.',
     'opportunity', now() - interval '3 days'),
    (uni, 'admin', 'seed_demo_admin', 'The library opens until 22:00 during exams',
     'From Monday until the end of the session, the library and the reading room stay open until 22:00, weekends included.',
     'info', now() - interval '4 days');
  insert into public.announcements (university_id, stream, club_id, author_id, title, body, category, starts_at, ends_at, place, online, link, created_at) values
    (uni, 'club', robotics, 'seed_demo_club_robotics', 'Robotics hackathon: build a line follower',
     'Teams of three, one weekend, one track. Kits are provided; bring a laptop. Prizes for the fastest and the most elegant robot.',
     'hackathon', date_trunc('hour', now()) + interval '9 days', date_trunc('hour', now()) + interval '10 days', 'Engineering block, room A2', false,
     'https://example.org/robotics-hackathon', now() - interval '1 day'),
    (uni, 'club', ieee, 'seed_demo_club_ieee', 'Talk: how a satellite phones home',
     'An engineer from a ground-station team explains how a small satellite sends its data back to Earth, and what students can build themselves.',
     'talk', date_trunc('hour', now()) + interval '3 days', date_trunc('hour', now()) + interval '3 days 1 hour 30 minutes', null, true,
     'https://example.org/ieee-talk', now() - interval '2 days'),
    (uni, 'club', theatre, 'seed_demo_club_theatre', 'Auditions for the spring play',
     'No experience needed. Prepare one minute of any text you like, in any language.',
     'show', date_trunc('hour', now()) + interval '12 days', null, 'Amphitheatre B', false, null, now() - interval '2 days'),
    (uni, 'club', chess, 'seed_demo_club_chess', 'Rapid chess tournament',
     'Seven rounds, 15 minutes per player. Sign up at the club table before the first round.',
     'competition', date_trunc('hour', now()) + interval '5 days', null, 'Student house, first floor', false, null, now() - interval '3 days'),
    (uni, 'club', ieee, 'seed_demo_club_ieee', 'IEEEXtreme practice night',
     'A night of past IEEEXtreme problems in teams of three, with pizza at midnight.',
     'workshop', date_trunc('hour', now()) + interval '20 days', null, 'Lab 4', false, 'https://example.org/ieeextreme', now() - interval '5 days');

  -- Campus: lost and found, maintenance reports.
  insert into public.lost_items (university_id, reporter_id, kind, title, description, place, contact, created_at) values
    (uni, 'seed_demo_youssef', 'found', 'Blue water bottle with stickers', 'Left on a bench after the 10:00 lecture.', 'Amphitheatre A', 'Ask at the porter''s lodge', now() - interval '6 hours'),
    (uni, 'seed_demo_mariem', 'found', 'Student card, Sami T.', null, 'Cafeteria', 'Handed in at the student affairs office', now() - interval '1 day'),
    (uni, 'seed_demo_hedi', 'lost', 'Black umbrella', 'Folding, with a wooden handle.', 'Library, ground floor', 'hedi.bouazizi@example.org', now() - interval '2 days'),
    (uni, 'seed_demo_nour', 'lost', 'USB stick with my project', 'Grey, 32 GB. My final-year project is on it, please write to me.', 'Lab 2', 'nour.chaabane@example.org', now() - interval '3 days');
  insert into public.maintenance_reports (university_id, reporter_id, category, place, description, status, staff_note, created_at) values
    (uni, 'seed_demo_sami', 'plumbing', 'Block B, first floor toilets', 'A tap has been running for two days.', 'in_progress', 'A plumber is booked for Thursday morning.', now() - interval '2 days'),
    (uni, 'seed_demo_youssef', 'it', 'Lab 2', 'The projector shows no image from the HDMI cable.', 'open', null, now() - interval '1 day');
  insert into public.maintenance_reports (university_id, reporter_id, category, place, description, status, staff_note, created_at, resolved_at) values
    (uni, 'seed_demo_ines', 'electricity', 'Library, reading room', 'Two ceiling lights flicker above the back tables.', 'resolved', 'Both lights were replaced.', now() - interval '6 days', now() - interval '4 days');

  -- Study groups. The creator joins through the table's trigger; the others are added here.
  insert into public.study_groups (university_id, creator_id, subject, title, description, meets, mode, capacity, contact)
  values (uni, 'seed_demo_sami', 'Databases', 'SQL before the exam', 'We go through past exams together. Bring questions.',
          'Wednesdays 16:00, library room 2', 'in_person', 8, 'Group chat: https://chat.example.org/sql')
  returning id into g_sql;
  insert into public.study_groups (university_id, creator_id, subject, title, description, meets, mode, capacity)
  values (uni, 'seed_demo_youssef', 'Algorithms', 'Dynamic programming, slowly', 'One problem a session, explained until it clicks.',
          'Saturdays 10:00, online', 'online', 3)
  returning id into g_dp;
  insert into public.study_groups (university_id, creator_id, subject, title, meets, mode, capacity)
  values (uni, 'seed_demo_nour', 'English', 'Speaking practice for the B2 test', 'Mondays 13:00, cafeteria terrace', 'in_person', 10)
  returning id into g_b2;
  insert into public.study_group_members (group_id, student_id) values
    (g_sql, 'seed_demo_ines'), (g_sql, 'seed_demo_mariem'),
    (g_dp, 'seed_demo_hedi'), (g_dp, 'seed_demo_sami'),
    (g_b2, 'seed_demo_ines');

  -- Health, for the psychologist's demo. Sami and Ines share their check-ins and have had a
  -- hard week, so the rule puts them on the care team's list; Youssef shares and is fine.
  -- Mariem checks in without sharing: no psychologist can see her. Consent comes first, as in
  -- the app, so each check-in is evaluated as it is saved.
  insert into public.health_consent (user_id, text_version, locale, granted_at) values
    ('seed_demo_sami', 1, 'en', now() - interval '20 days'),
    ('seed_demo_ines', 1, 'fr', now() - interval '15 days'),
    ('seed_demo_youssef', 1, 'ar', now() - interval '10 days');
  for d in reverse 13..1 loop
    insert into public.health_checkins (user_id, day, mood, sleep, stress) values
      ('seed_demo_sami', current_date - d,
        case when d <= 6 then 2 else 4 end, case when d <= 6 then 2 else 3 end, case when d <= 6 then 4 else 2 end),
      ('seed_demo_ines', current_date - d,
        case when d in (1, 2, 4, 5) then 2 when d <= 7 then 3 else 4 end, 3, case when d <= 7 then 4 else 3 end),
      ('seed_demo_youssef', current_date - d, case when d % 3 = 0 then 3 else 4 end, 4, 2),
      ('seed_demo_mariem', current_date - d, case when d % 4 = 0 then 2 else 4 end, 3, 3);
  end loop;
end $$;
