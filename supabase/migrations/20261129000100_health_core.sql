-- Unify · health core (milestone 3)
--
-- The sensitive core. A student's daily check-in (mood, sleep, stress) is private to them by
-- default. A student may choose to share: then, if their check-ins cross the rule that the
-- university's psychologists set, they appear to those psychologists by name with a summary,
-- and a psychologist may reach out and offer times to talk.
--
-- Hard rules, enforced here and proven in supabase/tests/health.test.mjs:
--   * Admins and the owner can read nothing about health. No policy gives them a row, no
--     function returns them health data, and no event about a student's health goes to
--     audit_events (which admins can read). Care actions are logged in care_events, which only
--     security-definer functions read: the student sees their own history, a psychologist sees
--     the history of a case they can open.
--   * Psychologists never read health_checkins directly. They get a summary through
--     security-definer functions, only for students who are sharing right now, who crossed the
--     threshold, and who study at their university.
--   * Turning sharing off works at once: open cases close, their summaries are erased, unanswered
--     offers to talk are withdrawn, and the student disappears from the psychologists' lists.
--   * The app never labels anyone. The database stores answers and counts, never a diagnosis.
--
-- Scales are 1 to 5. Mood: 1 very low … 5 great. Sleep: 1 barely slept … 5 very rested.
-- Stress: 1 calm … 5 overwhelmed (here a high number is the harder answer).


-- ─── Tables ───────────────────────────────────────────────────────────────────

create table public.health_checkins (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null references public.user_profiles (id) on delete cascade,
  day         date not null,
  mood        smallint not null check (mood between 1 and 5),
  sleep       smallint not null check (sleep between 1 and 5),
  stress      smallint not null check (stress between 1 and 5),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, day)
);

create trigger health_checkins_touch
  before update on public.health_checkins
  for each row execute function app.touch_updated_at();

-- One row per time a student turned sharing on. The open row (revoked_at is null) is the
-- current consent. text_version identifies the exact sentence they agreed to.
create table public.health_consent (
  id            uuid primary key default gen_random_uuid(),
  user_id       text not null references public.user_profiles (id) on delete cascade,
  text_version  smallint not null check (text_version >= 1),
  locale        text not null check (locale in ('en', 'fr', 'ar')),
  granted_at    timestamptz not null default now(),
  revoked_at    timestamptz,
  check (revoked_at is null or revoked_at >= granted_at)
);
create unique index health_consent_one_active_idx on public.health_consent (user_id) where revoked_at is null;

-- The rule that decides when a sharing student appears to the psychologists. One row per
-- university, created with gentle placeholder values that psychologists edit. A student
-- appears when, within the last window_days days, any enabled condition is met.
create table public.burnout_thresholds (
  university_id    uuid primary key references public.universities (id) on delete cascade,
  window_days      smallint not null default 7 check (window_days between 3 and 28),
  mood_enabled     boolean not null default true,
  mood_at_most     smallint not null default 2 check (mood_at_most between 1 and 4),
  mood_days        smallint not null default 4 check (mood_days >= 1),
  sleep_enabled    boolean not null default true,
  sleep_at_most    smallint not null default 2 check (sleep_at_most between 1 and 4),
  sleep_days       smallint not null default 5 check (sleep_days >= 1),
  stress_enabled   boolean not null default true,
  stress_at_least  smallint not null default 4 check (stress_at_least between 2 and 5),
  stress_days      smallint not null default 5 check (stress_days >= 1),
  -- After a psychologist closes a case, the same student isn't raised again for this long.
  cooldown_days    smallint not null default 14 check (cooldown_days between 0 and 90),
  updated_by       text,
  updated_at       timestamptz not null default now(),
  check (mood_days <= window_days and sleep_days <= window_days and stress_days <= window_days),
  check (mood_enabled or sleep_enabled or stress_enabled)
);

-- The university's well-being service as students see it ("Need to talk?"), plus the care
-- team's choice about anonymous campus trends for the administration (off by default).
create table public.care_settings (
  university_id     uuid primary key references public.universities (id) on delete cascade,
  service_name      text check (service_name is null or length(service_name) <= 120),
  place             text check (place is null or length(place) <= 200),
  hours             text check (hours is null or length(hours) <= 200),
  contact_email     text check (contact_email is null or contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone     text check (contact_phone is null or contact_phone ~ '^[0-9 +()-]{4,24}$'),
  share_aggregates  boolean not null default false,
  updated_by        text,
  updated_at        timestamptz not null default now()
);

-- Every university gets both rows the moment it exists.
create function app.create_care_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.burnout_thresholds (university_id) values (new.id) on conflict do nothing;
  insert into public.care_settings (university_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger universities_care_rows
  after insert on public.universities
  for each row execute function app.create_care_rows();

insert into public.burnout_thresholds (university_id) select id from public.universities on conflict do nothing;
insert into public.care_settings (university_id) select id from public.universities on conflict do nothing;

create type public.care_flag_status as enum ('open', 'contacted', 'closed');

-- A student who crossed the threshold while sharing. summary is a snapshot of the counts at
-- that moment; it is erased if the student stops sharing. note is the psychologist's own.
create table public.psych_flags (
  id             uuid primary key default gen_random_uuid(),
  student_id     text not null references public.user_profiles (id) on delete cascade,
  university_id  uuid not null references public.universities (id) on delete cascade,
  status         public.care_flag_status not null default 'open',
  summary        jsonb,
  assigned_to    text references public.user_profiles (id) on delete set null,
  note           text check (note is null or length(note) <= 4000),
  raised_at      timestamptz not null default now(),
  closed_at      timestamptz,
  close_reason   text check (close_reason in ('resolved', 'no_action', 'sharing_off', 'data_deleted')),
  updated_at     timestamptz not null default now(),
  check ((status = 'closed') = (closed_at is not null))
);
create unique index psych_flags_one_open_idx on public.psych_flags (student_id) where status <> 'closed';
create index psych_flags_university_idx on public.psych_flags (university_id, status, raised_at desc);

create trigger psych_flags_touch
  before update on public.psych_flags
  for each row execute function app.touch_updated_at();

create type public.care_outreach_status as enum ('sent', 'booked', 'declined', 'cancelled', 'withdrawn');

-- A psychologist reaching out: a short message and one to three times to talk. The student
-- books one, or says not now. Built for students who would never book themselves.
create table public.care_outreach (
  id               uuid primary key default gen_random_uuid(),
  flag_id          uuid not null references public.psych_flags (id) on delete cascade,
  student_id       text not null references public.user_profiles (id) on delete cascade,
  psychologist_id  text not null references public.user_profiles (id),
  message          text not null check (length(btrim(message)) between 1 and 2000),
  status           public.care_outreach_status not null default 'sent',
  student_reply    text check (student_reply is null or length(student_reply) <= 500),
  cancelled_by     text check (cancelled_by in ('student', 'psychologist')),
  cancel_note      text check (cancel_note is null or length(cancel_note) <= 500),
  created_at       timestamptz not null default now(),
  responded_at     timestamptz
);
create index care_outreach_student_idx on public.care_outreach (student_id, created_at desc);
create index care_outreach_psychologist_idx on public.care_outreach (psychologist_id, status);
create index care_outreach_flag_idx on public.care_outreach (flag_id);

create table public.care_slots (
  id           uuid primary key default gen_random_uuid(),
  outreach_id  uuid not null references public.care_outreach (id) on delete cascade,
  starts_at    timestamptz not null,
  minutes      smallint not null default 30 check (minutes between 15 and 120),
  mode         text not null check (mode in ('in_person', 'online')),
  place        text check (place is null or length(place) <= 200),
  booked       boolean not null default false
);
create index care_slots_outreach_idx on public.care_slots (outreach_id, starts_at);
create unique index care_slots_one_booked_idx on public.care_slots (outreach_id) where booked;

-- The care trail. Append-only, never readable by admins or the owner. Actions:
--   sharing.on, sharing.off, health.deleted                          (by the student)
--   flag.raised                                                      (by the threshold check)
--   flag.viewed, flag.taken, flag.closed, outreach.sent,
--   outreach.withdrawn, thresholds.updated, service.updated          (by a psychologist)
--   outreach.booked, outreach.declined, booking.cancelled            (either side)
create table public.care_events (
  id             bigint generated always as identity primary key,
  occurred_at    timestamptz not null default now(),
  university_id  uuid not null,
  student_id     text,
  flag_id        uuid,
  actor_id       text,
  action         text not null check (action ~ '^[a-z_]+(\.[a-z_]+)+$'),
  details        jsonb not null default '{}'::jsonb
);
create index care_events_student_idx on public.care_events (student_id, occurred_at desc);
create index care_events_flag_idx on public.care_events (flag_id, occurred_at desc);

create trigger care_events_append_only
  before update or delete on public.care_events
  for each row execute function app.forbid_audit_changes();
create trigger care_events_no_truncate
  before truncate on public.care_events
  for each statement execute function app.forbid_audit_changes();


-- ─── Helpers ──────────────────────────────────────────────────────────────────

create function app.care_log(
  p_action text, p_university uuid, p_student text, p_flag uuid, p_details jsonb default '{}'::jsonb
) returns void
language sql security definer set search_path = '' as $$
  insert into public.care_events (university_id, student_id, flag_id, actor_id, action, details)
  values (p_university, p_student, p_flag, app.uid(), p_action, coalesce(p_details, '{}'::jsonb))
$$;

create function app.is_sharing(p_student text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.health_consent where user_id = p_student and revoked_at is null)
$$;

-- How a person appears to the care team: their real name, else the start of their email.
create function app.person_name(p_id text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(btrim(real_name), ''), split_part(email, '@', 1))
  from public.user_profiles where id = p_id
$$;

-- May the calling psychologist open this case? Same university, the student is sharing right
-- now, and the case is unassigned or theirs.
create function app.can_open_flag(p_flag public.psych_flags) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.has_role('psychologist')
     and p_flag.university_id = app.my_university()
     and app.is_sharing(p_flag.student_id)
     and (p_flag.assigned_to is null or p_flag.assigned_to = app.uid())
$$;

-- Counts over a window of days ending on p_to, against one university's rule.
create function app.checkin_window(p_student text, p_to date, p_t public.burnout_thresholds)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'from', p_to - (p_t.window_days - 1),
    'to', p_to,
    'window_days', p_t.window_days,
    'checkins', count(*),
    'low_mood_days', count(*) filter (where c.mood <= p_t.mood_at_most),
    'low_sleep_days', count(*) filter (where c.sleep <= p_t.sleep_at_most),
    'high_stress_days', count(*) filter (where c.stress >= p_t.stress_at_least),
    'average', jsonb_build_object(
      'mood', round(avg(c.mood), 1),
      'sleep', round(avg(c.sleep), 1),
      'stress', round(avg(c.stress), 1)
    )
  )
  from public.health_checkins c
  where c.user_id = p_student and c.day between p_to - (p_t.window_days - 1) and p_to
$$;

create function app.thresholds_json(t public.burnout_thresholds) returns jsonb
language sql immutable as $$
  select jsonb_build_object(
    'window_days', t.window_days,
    'mood_enabled', t.mood_enabled, 'mood_at_most', t.mood_at_most, 'mood_days', t.mood_days,
    'sleep_enabled', t.sleep_enabled, 'sleep_at_most', t.sleep_at_most, 'sleep_days', t.sleep_days,
    'stress_enabled', t.stress_enabled, 'stress_at_least', t.stress_at_least, 'stress_days', t.stress_days,
    'cooldown_days', t.cooldown_days,
    'updated_at', t.updated_at
  )
$$;

-- The threshold check. Raises a case when a sharing student meets an enabled condition, unless
-- they already have an open case or a psychologist closed one within the cooldown.
create function app.evaluate_health_flag(p_student text, p_day date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_university uuid;
  t            public.burnout_thresholds;
  v_window     jsonb;
  v_rules      text[] := '{}';
  v_flag       uuid;
begin
  select university_id into v_university
  from public.user_profiles where id = p_student and role = 'student' and status = 'active';
  if v_university is null or not app.is_sharing(p_student) then
    return null;
  end if;
  if exists (select 1 from public.psych_flags where student_id = p_student and status <> 'closed') then
    return null;
  end if;

  select * into t from public.burnout_thresholds where university_id = v_university;
  if not found then
    return null;
  end if;
  if exists (
    select 1 from public.psych_flags
    where student_id = p_student and close_reason in ('resolved', 'no_action')
      and closed_at > now() - make_interval(days => t.cooldown_days)
  ) then
    return null;
  end if;

  v_window := app.checkin_window(p_student, p_day, t);
  if t.mood_enabled and (v_window ->> 'low_mood_days')::int >= t.mood_days then
    v_rules := array_append(v_rules, 'mood');
  end if;
  if t.sleep_enabled and (v_window ->> 'low_sleep_days')::int >= t.sleep_days then
    v_rules := array_append(v_rules, 'sleep');
  end if;
  if t.stress_enabled and (v_window ->> 'high_stress_days')::int >= t.stress_days then
    v_rules := array_append(v_rules, 'stress');
  end if;
  if cardinality(v_rules) = 0 then
    return null;
  end if;

  insert into public.psych_flags (student_id, university_id, summary)
  values (p_student, v_university,
          v_window || jsonb_build_object('rules', to_jsonb(v_rules), 'thresholds', app.thresholds_json(t)))
  returning id into v_flag;
  insert into public.care_events (university_id, student_id, flag_id, actor_id, action, details)
  values (v_university, p_student, v_flag, null, 'flag.raised', jsonb_build_object('rules', to_jsonb(v_rules)));
  return v_flag;
end $$;

create function app.on_checkin_saved() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.evaluate_health_flag(new.user_id, new.day);
  return null;
end $$;

create trigger health_checkins_evaluate
  after insert or update of mood, sleep, stress on public.health_checkins
  for each row execute function app.on_checkin_saved();

-- Stop sharing: close open cases with the reason, erase their summaries, withdraw offers the
-- student hasn't answered. Booked chats stay booked; the student can cancel them.
create function app.stop_sharing(p_student text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_university uuid;
begin
  select university_id into v_university from public.user_profiles where id = p_student;
  update public.health_consent set revoked_at = now() where user_id = p_student and revoked_at is null;
  update public.care_outreach o set status = 'withdrawn', responded_at = now()
   where o.student_id = p_student and o.status = 'sent';
  update public.psych_flags
     set status = 'closed', closed_at = now(), close_reason = p_reason, summary = null
   where student_id = p_student and status <> 'closed';
  update public.psych_flags set summary = null where student_id = p_student and summary is not null;
end $$;

revoke all on all functions in schema app from public;


-- ─── API: students ────────────────────────────────────────────────────────────

-- Save today's check-in (or change it). The client sends its local date; the server accepts
-- the day before and after its own date so every time zone works, and nothing older.
create function public.save_checkin(p_day date, p_mood int, p_sleep int, p_stress int)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid  text := app.uid();
  v_row  public.health_checkins;
begin
  if not app.has_role('student') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_day is null or p_day < current_date - 1 or p_day > current_date + 1 then
    raise exception 'day_out_of_range' using errcode = 'P0001';
  end if;
  if p_mood not between 1 and 5 or p_sleep not between 1 and 5 or p_stress not between 1 and 5 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  insert into public.health_checkins (user_id, day, mood, sleep, stress)
  values (v_uid, p_day, p_mood, p_sleep, p_stress)
  on conflict (user_id, day) do update
    set mood = excluded.mood, sleep = excluded.sleep, stress = excluded.stress
  returning * into v_row;

  return jsonb_build_object('day', v_row.day, 'mood', v_row.mood, 'sleep', v_row.sleep, 'stress', v_row.stress,
                            'updated_at', v_row.updated_at);
end $$;

-- Everything the student's Sharing and Health screens need, in one call.
create function public.my_health_sharing() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid      text := app.uid();
  v_profile  public.user_profiles;
  v_consent  public.health_consent;
begin
  if not app.has_role('student') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into v_profile from public.user_profiles where id = v_uid;
  select * into v_consent from public.health_consent where user_id = v_uid and revoked_at is null;

  return jsonb_build_object(
    'sharing', v_consent.id is not null,
    'since', v_consent.granted_at,
    'text_version', v_consent.text_version,
    'name', v_profile.real_name,
    'history', coalesce((
      select jsonb_agg(h order by h.at desc)
      from (
        select e.occurred_at as at, e.action,
               case when e.actor_id is not null and e.actor_id <> v_uid then app.person_name(e.actor_id) end as by
        from public.care_events e
        where e.student_id = v_uid
          and e.action in ('sharing.on', 'sharing.off', 'health.deleted', 'flag.raised', 'flag.viewed',
                           'outreach.sent', 'outreach.booked', 'outreach.declined', 'booking.cancelled')
        order by e.occurred_at desc
        limit 50
      ) h
    ), '[]'::jsonb),
    'outreach', coalesce((
      select jsonb_agg(o order by o.created_at desc)
      from (
        select x.id, x.status, x.message, x.created_at, x.responded_at, x.student_reply as reply,
               x.cancelled_by, x.cancel_note,
               app.person_name(x.psychologist_id) as from_name,
               coalesce((
                 select jsonb_agg(jsonb_build_object('id', s.id, 'starts_at', s.starts_at, 'minutes', s.minutes,
                                                     'mode', s.mode, 'place', s.place, 'booked', s.booked)
                                  order by s.starts_at)
                 from public.care_slots s where s.outreach_id = x.id
               ), '[]'::jsonb) as slots
        from public.care_outreach x
        where x.student_id = v_uid and x.status <> 'withdrawn'
        order by x.created_at desc
        limit 10
      ) o
    ), '[]'::jsonb),
    'service', (
      select jsonb_build_object('name', s.service_name, 'place', s.place, 'hours', s.hours,
                                'email', s.contact_email, 'phone', s.contact_phone)
      from public.care_settings s where s.university_id = v_profile.university_id
    )
  );
end $$;

-- Turn sharing on (with the name the care team will see) or off.
create function public.set_health_sharing(
  p_on            boolean,
  p_name          text default null,
  p_text_version  int default 1,
  p_locale        text default 'en'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid         text := app.uid();
  v_university  uuid := app.my_university();
  v_name        text := nullif(btrim(p_name), '');
begin
  if not app.has_role('student') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if p_on then
    if app.is_sharing(v_uid) then
      return public.my_health_sharing();
    end if;
    if v_name is not null and length(v_name) not between 2 and 120 then
      raise exception 'invalid_input' using errcode = 'P0001';
    end if;
    if v_name is not null then
      update public.user_profiles set real_name = v_name where id = v_uid;
    end if;
    if (select nullif(btrim(real_name), '') from public.user_profiles where id = v_uid) is null then
      raise exception 'name_required' using errcode = 'P0001';
    end if;
    if p_text_version is null or p_text_version < 1 or coalesce(p_locale, '') not in ('en', 'fr', 'ar') then
      raise exception 'invalid_input' using errcode = 'P0001';
    end if;
    insert into public.health_consent (user_id, text_version, locale) values (v_uid, p_text_version, p_locale);
    perform app.care_log('sharing.on', v_university, v_uid, null,
                         jsonb_build_object('text_version', p_text_version, 'locale', p_locale));
    -- Recent check-ins count from the moment the student says yes.
    perform app.evaluate_health_flag(v_uid, current_date);
  elsif app.is_sharing(v_uid) then
    perform app.stop_sharing(v_uid, 'sharing_off');
    perform app.care_log('sharing.off', v_university, v_uid, null);
  end if;

  return public.my_health_sharing();
end $$;

-- Book one of the offered times, or say not now. An optional short reply goes with either.
create function public.respond_to_care_outreach(p_outreach uuid, p_slot uuid default null, p_reply text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid  text := app.uid();
  v_o    public.care_outreach;
begin
  if not app.has_role('student') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into v_o from public.care_outreach where id = p_outreach and student_id = v_uid for update;
  if not found then
    raise exception 'outreach_not_found' using errcode = 'P0001';
  end if;
  if v_o.status <> 'sent' then
    raise exception 'outreach_closed' using errcode = 'P0001';
  end if;
  if p_reply is not null and length(p_reply) > 500 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  if p_slot is not null then
    update public.care_slots set booked = true
     where id = p_slot and outreach_id = v_o.id and starts_at > now();
    if not found then
      raise exception 'slot_unavailable' using errcode = 'P0001';
    end if;
    update public.care_outreach set status = 'booked', responded_at = now(), student_reply = nullif(btrim(p_reply), '')
     where id = v_o.id;
    perform app.care_log('outreach.booked', app.my_university(), v_uid, v_o.flag_id,
                         jsonb_build_object('outreach', v_o.id));
  else
    update public.care_outreach set status = 'declined', responded_at = now(), student_reply = nullif(btrim(p_reply), '')
     where id = v_o.id;
    perform app.care_log('outreach.declined', app.my_university(), v_uid, v_o.flag_id,
                         jsonb_build_object('outreach', v_o.id));
  end if;
  return public.my_health_sharing();
end $$;

-- Cancel a booked chat. Either the student or the psychologist who offered it.
create function public.cancel_care_booking(p_outreach uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid  text := app.uid();
  v_o    public.care_outreach;
begin
  select * into v_o from public.care_outreach where id = p_outreach for update;
  if not found
     or not ((app.has_role('student') and v_o.student_id = v_uid)
             or (app.has_role('psychologist') and v_o.psychologist_id = v_uid)) then
    raise exception 'outreach_not_found' using errcode = 'P0001';
  end if;
  if v_o.status <> 'booked' then
    raise exception 'outreach_closed' using errcode = 'P0001';
  end if;
  if p_reason is not null and length(p_reason) > 500 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  update public.care_outreach set status = 'cancelled', responded_at = now(),
         cancelled_by = case when v_o.student_id = v_uid then 'student' else 'psychologist' end,
         cancel_note = nullif(btrim(p_reason), '')
   where id = v_o.id;
  perform app.care_log('booking.cancelled', (select university_id from public.psych_flags where id = v_o.flag_id),
                       v_o.student_id, v_o.flag_id,
                       jsonb_build_object('outreach', v_o.id, 'by', case when v_o.student_id = v_uid then 'student' else 'psychologist' end));
end $$;

-- Delete every check-in. Sharing turns off too, and open cases close.
create function public.delete_my_health_data() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid  text := app.uid();
begin
  if not app.has_role('student') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  perform app.stop_sharing(v_uid, 'data_deleted');
  delete from public.health_checkins where user_id = v_uid;
  perform app.care_log('health.deleted', app.my_university(), v_uid, null);
end $$;


-- ─── API: psychologists ───────────────────────────────────────────────────────

-- The rule and the service details, for the care team's settings screen.
create function public.get_care_settings() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  t  public.burnout_thresholds;
  s  public.care_settings;
begin
  if not app.has_role('psychologist') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into t from public.burnout_thresholds where university_id = app.my_university();
  select * into s from public.care_settings where university_id = app.my_university();
  return jsonb_build_object(
    'thresholds', app.thresholds_json(t),
    'thresholds_updated_by', app.person_name(t.updated_by),
    'service', jsonb_build_object('name', s.service_name, 'place', s.place, 'hours', s.hours,
                                  'email', s.contact_email, 'phone', s.contact_phone),
    'share_aggregates', s.share_aggregates
  );
end $$;

create function public.update_burnout_thresholds(
  p_window_days     int,
  p_mood_enabled    boolean, p_mood_at_most    int, p_mood_days    int,
  p_sleep_enabled   boolean, p_sleep_at_most   int, p_sleep_days   int,
  p_stress_enabled  boolean, p_stress_at_least int, p_stress_days  int,
  p_cooldown_days   int
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_university  uuid := app.my_university();
  v_before      public.burnout_thresholds;
  v_after       public.burnout_thresholds;
begin
  if not app.has_role('psychologist') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into v_before from public.burnout_thresholds where university_id = v_university;
  begin
    update public.burnout_thresholds set
      window_days = p_window_days,
      mood_enabled = p_mood_enabled, mood_at_most = p_mood_at_most, mood_days = p_mood_days,
      sleep_enabled = p_sleep_enabled, sleep_at_most = p_sleep_at_most, sleep_days = p_sleep_days,
      stress_enabled = p_stress_enabled, stress_at_least = p_stress_at_least, stress_days = p_stress_days,
      cooldown_days = p_cooldown_days,
      updated_by = app.uid(), updated_at = now()
    where university_id = v_university
    returning * into v_after;
  exception when check_violation or not_null_violation or numeric_value_out_of_range then
    raise exception 'invalid_input' using errcode = 'P0001';
  end;
  perform app.care_log('thresholds.updated', v_university, null, null,
                       jsonb_build_object('before', app.thresholds_json(v_before), 'after', app.thresholds_json(v_after)));
  -- Not personal data, so it also goes on the university's audit trail.
  perform app.audit('care.thresholds_updated', 'university', v_university::text, v_university,
                    jsonb_build_object('after', app.thresholds_json(v_after) - 'updated_at'));
  return public.get_care_settings();
end $$;

create function public.update_care_service(
  p_name text, p_place text, p_hours text, p_email text, p_phone text, p_share_aggregates boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_university  uuid := app.my_university();
  v_before      boolean;
begin
  if not app.has_role('psychologist') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select share_aggregates into v_before from public.care_settings where university_id = v_university;
  begin
    update public.care_settings set
      service_name = nullif(btrim(p_name), ''),
      place = nullif(btrim(p_place), ''),
      hours = nullif(btrim(p_hours), ''),
      contact_email = lower(nullif(btrim(p_email), '')),
      contact_phone = nullif(btrim(p_phone), ''),
      share_aggregates = coalesce(p_share_aggregates, false),
      updated_by = app.uid(), updated_at = now()
    where university_id = v_university;
  exception when check_violation then
    raise exception 'invalid_input' using errcode = 'P0001';
  end;
  perform app.care_log('service.updated', v_university, null, null);
  if v_before is distinct from coalesce(p_share_aggregates, false) then
    perform app.audit(case when p_share_aggregates then 'care.aggregates_on' else 'care.aggregates_off' end,
                      'university', v_university::text, v_university);
  end if;
  return public.get_care_settings();
end $$;

-- The psychologist's list. Open cases (and with p_closed, closed ones) of sharing students at
-- their university that are unassigned or theirs.
create function public.care_flags(p_closed boolean default false) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.has_role('psychologist') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(x order by x.raised_at desc)
    from (
      select f.id, f.status, f.raised_at, f.closed_at, f.close_reason,
             app.person_name(f.student_id) as name,
             f.summary,
             coalesce(f.assigned_to = app.uid(), false) as mine,
             (select o.status from public.care_outreach o where o.flag_id = f.id order by o.created_at desc limit 1)
               as outreach_status,
             (select min(s.starts_at) from public.care_slots s join public.care_outreach o on o.id = s.outreach_id
               where o.flag_id = f.id and o.status = 'booked' and s.booked and s.starts_at > now()) as next_chat
      from public.psych_flags f
      where app.can_open_flag(f) and ((f.status = 'closed') = p_closed)
      order by f.raised_at desc
      limit 200
    ) x
  ), '[]'::jsonb);
end $$;

-- One case: the student's name and email, the summary, the last 28 days of check-ins (live,
-- while they share), the offers to talk, the psychologist's note and the case history.
create function public.care_flag(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid   text := app.uid();
  f       public.psych_flags;
  t       public.burnout_thresholds;
begin
  select * into f from public.psych_flags where id = p_id;
  if not found or not app.can_open_flag(f) then
    raise exception 'flag_not_found' using errcode = 'P0001';
  end if;
  select * into t from public.burnout_thresholds where university_id = f.university_id;

  -- Opening a case is logged once a day per psychologist, so the student can see it.
  if not exists (
    select 1 from public.care_events
    where flag_id = f.id and actor_id = v_uid and action = 'flag.viewed' and occurred_at > now() - interval '1 day'
  ) then
    perform app.care_log('flag.viewed', f.university_id, f.student_id, f.id);
  end if;

  return jsonb_build_object(
    'id', f.id,
    'status', f.status,
    'raised_at', f.raised_at,
    'closed_at', f.closed_at,
    'close_reason', f.close_reason,
    'mine', coalesce(f.assigned_to = v_uid, false),
    'assigned', f.assigned_to is not null,
    'note', f.note,
    'student', jsonb_build_object(
      'name', app.person_name(f.student_id),
      'email', (select email from public.user_profiles where id = f.student_id)
    ),
    'summary', f.summary,
    'now', app.checkin_window(f.student_id, current_date, t),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('day', c.day, 'mood', c.mood, 'sleep', c.sleep, 'stress', c.stress)
                       order by c.day)
      from public.health_checkins c
      where c.user_id = f.student_id and c.day > current_date - 28
    ), '[]'::jsonb),
    'outreach', coalesce((
      select jsonb_agg(o order by o.created_at desc)
      from (
        select x.id, x.status, x.message, x.created_at, x.responded_at, x.student_reply as reply,
               x.cancelled_by, x.cancel_note,
               app.person_name(x.psychologist_id) as from_name, x.psychologist_id = v_uid as mine,
               coalesce((
                 select jsonb_agg(jsonb_build_object('id', s.id, 'starts_at', s.starts_at, 'minutes', s.minutes,
                                                     'mode', s.mode, 'place', s.place, 'booked', s.booked)
                                  order by s.starts_at)
                 from public.care_slots s where s.outreach_id = x.id
               ), '[]'::jsonb) as slots
        from public.care_outreach x
        where x.flag_id = f.id
      ) o
    ), '[]'::jsonb),
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('at', e.occurred_at, 'action', e.action,
                                          'by', case when e.actor_id = f.student_id then null
                                                     else app.person_name(e.actor_id) end,
                                          'by_student', e.actor_id = f.student_id)
                       order by e.occurred_at desc)
      from public.care_events e
      where e.flag_id = f.id and e.action <> 'flag.viewed'
    ), '[]'::jsonb)
  );
end $$;

create function public.take_care_flag(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  f  public.psych_flags;
begin
  select * into f from public.psych_flags where id = p_id for update;
  if not found or not app.can_open_flag(f) then
    raise exception 'flag_not_found' using errcode = 'P0001';
  end if;
  if f.status = 'closed' then
    raise exception 'flag_closed' using errcode = 'P0001';
  end if;
  if f.assigned_to is null then
    update public.psych_flags set assigned_to = app.uid() where id = f.id;
    perform app.care_log('flag.taken', f.university_id, f.student_id, f.id);
  end if;
end $$;

-- Reach out with a message and one to three times: [{ starts_at, minutes, mode, place }].
create function public.send_care_outreach(p_flag uuid, p_message text, p_slots jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid  text := app.uid();
  f      public.psych_flags;
  v_id   uuid;
  v_slot jsonb;
  v_at   timestamptz;
begin
  select * into f from public.psych_flags where id = p_flag for update;
  if not found or not app.can_open_flag(f) then
    raise exception 'flag_not_found' using errcode = 'P0001';
  end if;
  if f.status = 'closed' then
    raise exception 'flag_closed' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.care_outreach where flag_id = f.id and status = 'sent') then
    raise exception 'outreach_pending' using errcode = 'P0001';
  end if;
  if p_message is null or length(btrim(p_message)) not between 1 and 2000
     or jsonb_typeof(p_slots) is distinct from 'array'
     or jsonb_array_length(p_slots) not between 1 and 3 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  update public.psych_flags set assigned_to = coalesce(assigned_to, v_uid), status = 'contacted' where id = f.id;
  insert into public.care_outreach (flag_id, student_id, psychologist_id, message)
  values (f.id, f.student_id, v_uid, btrim(p_message))
  returning id into v_id;

  begin
    for v_slot in select * from jsonb_array_elements(p_slots) loop
      v_at := (v_slot ->> 'starts_at')::timestamptz;
      if v_at is null or v_at < now() + interval '30 minutes' or v_at > now() + interval '60 days' then
        raise exception 'slot_in_past' using errcode = 'P0001';
      end if;
      insert into public.care_slots (outreach_id, starts_at, minutes, mode, place)
      values (v_id, v_at, coalesce((v_slot ->> 'minutes')::smallint, 30), v_slot ->> 'mode',
              nullif(btrim(v_slot ->> 'place'), ''));
    end loop;
  exception
    when check_violation or not_null_violation or invalid_datetime_format or invalid_text_representation
         or numeric_value_out_of_range or datetime_field_overflow then
      raise exception 'invalid_input' using errcode = 'P0001';
  end;

  perform app.care_log('outreach.sent', f.university_id, f.student_id, f.id,
                       jsonb_build_object('outreach', v_id, 'slots', jsonb_array_length(p_slots)));
  return v_id;
end $$;

create function public.withdraw_care_outreach(p_outreach uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_o  public.care_outreach;
begin
  select * into v_o from public.care_outreach where id = p_outreach for update;
  if not found or not app.has_role('psychologist') or v_o.psychologist_id <> app.uid() then
    raise exception 'outreach_not_found' using errcode = 'P0001';
  end if;
  if v_o.status <> 'sent' then
    raise exception 'outreach_closed' using errcode = 'P0001';
  end if;
  update public.care_outreach set status = 'withdrawn', responded_at = now() where id = v_o.id;
  perform app.care_log('outreach.withdrawn', app.my_university(), v_o.student_id, v_o.flag_id,
                       jsonb_build_object('outreach', v_o.id));
end $$;

create function public.save_care_note(p_id uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  f  public.psych_flags;
begin
  select * into f from public.psych_flags where id = p_id for update;
  if not found or not app.can_open_flag(f) then
    raise exception 'flag_not_found' using errcode = 'P0001';
  end if;
  if p_note is not null and length(p_note) > 4000 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  update public.psych_flags set note = nullif(btrim(p_note), ''), assigned_to = coalesce(assigned_to, app.uid())
   where id = f.id;
end $$;

create function public.close_care_flag(p_id uuid, p_reason text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  f  public.psych_flags;
begin
  select * into f from public.psych_flags where id = p_id for update;
  if not found or not app.can_open_flag(f) then
    raise exception 'flag_not_found' using errcode = 'P0001';
  end if;
  if f.status = 'closed' then
    raise exception 'flag_closed' using errcode = 'P0001';
  end if;
  if p_reason not in ('resolved', 'no_action') or (p_note is not null and length(p_note) > 4000) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  update public.care_outreach set status = 'withdrawn', responded_at = now() where flag_id = f.id and status = 'sent';
  update public.psych_flags
     set status = 'closed', closed_at = now(), close_reason = p_reason,
         note = coalesce(nullif(btrim(p_note), ''), note), assigned_to = coalesce(assigned_to, app.uid())
   where id = f.id;
  perform app.care_log('flag.closed', f.university_id, f.student_id, f.id, jsonb_build_object('reason', p_reason));
end $$;

-- Booked chats coming up for the calling psychologist.
create function public.care_appointments() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.has_role('psychologist') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(x order by x.starts_at)
    from (
      select o.id as outreach_id, o.flag_id, s.starts_at, s.minutes, s.mode, s.place,
             app.person_name(o.student_id) as name, o.student_reply as reply
      from public.care_outreach o
      join public.care_slots s on s.outreach_id = o.id and s.booked
      where o.psychologist_id = app.uid() and o.status = 'booked' and s.starts_at > now() - interval '2 hours'
      order by s.starts_at
      limit 100
    ) x
  ), '[]'::jsonb);
end $$;


-- ─── API: administration (optional, off unless the care team turns it on) ─────

-- Anonymous campus trends: completed weeks only (so totals can't be compared mid-week), and
-- only weeks where at least 20 different students checked in. Never individuals.
create function public.campus_wellbeing() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_university  uuid := app.my_university();
  v_enabled     boolean;
begin
  if not app.has_role('admin') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select share_aggregates into v_enabled from public.care_settings where university_id = v_university;
  if not coalesce(v_enabled, false) then
    return jsonb_build_object('enabled', false, 'min_group', 20, 'weeks', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'enabled', true,
    'min_group', 20,
    'weeks', coalesce((
      select jsonb_agg(w order by w.week_start)
      from (
        select date_trunc('week', c.day::timestamp)::date as week_start,
               count(distinct c.user_id) as students,
               round(avg(c.mood), 1) as mood, round(avg(c.sleep), 1) as sleep, round(avg(c.stress), 1) as stress
        from public.health_checkins c
        join public.user_profiles p on p.id = c.user_id
        where p.university_id = v_university
          and c.day >= date_trunc('week', current_date::timestamp)::date - 84
          and date_trunc('week', c.day::timestamp)::date + 6 <= current_date - 2
        group by 1
        having count(distinct c.user_id) >= 20
      ) w
    ), '[]'::jsonb)
  );
end $$;


-- ─── Grants and row-level security ────────────────────────────────────────────

alter table public.health_checkins enable row level security;
alter table public.health_consent enable row level security;
alter table public.burnout_thresholds enable row level security;
alter table public.care_settings enable row level security;
alter table public.psych_flags enable row level security;
alter table public.care_outreach enable row level security;
alter table public.care_slots enable row level security;
alter table public.care_events enable row level security;

revoke all on public.health_checkins, public.health_consent, public.burnout_thresholds, public.care_settings,
              public.psych_flags, public.care_outreach, public.care_slots, public.care_events
  from anon, authenticated;

-- A student reads their own check-ins and consent history. Nobody else has a policy here:
-- not psychologists, not admins, not the owner.
grant select on public.health_checkins, public.health_consent to authenticated;
create policy "Students read their own check-ins"
  on public.health_checkins for select to authenticated
  using (user_id = app.uid() and app.has_role('student'));
create policy "Students read their own sharing history"
  on public.health_consent for select to authenticated
  using (user_id = app.uid() and app.has_role('student'));

-- burnout_thresholds, care_settings, psych_flags, care_outreach, care_slots and care_events
-- have no policies: they are reached only through the functions above.

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.save_checkin(date, int, int, int)',
    'public.my_health_sharing()',
    'public.set_health_sharing(boolean, text, int, text)',
    'public.respond_to_care_outreach(uuid, uuid, text)',
    'public.cancel_care_booking(uuid, text)',
    'public.delete_my_health_data()',
    'public.get_care_settings()',
    'public.update_burnout_thresholds(int, boolean, int, int, boolean, int, int, boolean, int, int, int)',
    'public.update_care_service(text, text, text, text, text, boolean)',
    'public.care_flags(boolean)',
    'public.care_flag(uuid)',
    'public.take_care_flag(uuid)',
    'public.send_care_outreach(uuid, text, jsonb)',
    'public.withdraw_care_outreach(uuid)',
    'public.save_care_note(uuid, text)',
    'public.close_care_flag(uuid, text, text)',
    'public.care_appointments()',
    'public.campus_wellbeing()'
  ] loop
    execute format('revoke all on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end $$;
