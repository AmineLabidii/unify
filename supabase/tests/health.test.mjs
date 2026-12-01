// Health core: check-ins, sharing, the threshold, cases, reaching out, and the hard rule that
// admins and the owner see nothing about anyone's health.
// Run: npm run test:db
import { createChecks, createDatabase } from './harness.mjs';

const { db, as } = await createDatabase();
const { check, done } = createChecks();

const ISI = '00000000-0000-0000-0000-000000000001';
const ENIT = '00000000-0000-0000-0000-000000000002';
await db.exec(`
  insert into universities (id, slug, name) values ('${ISI}', 'isi', 'ISI'), ('${ENIT}', 'enit', 'ENIT');
  insert into user_profiles (id, university_id, role, email, real_name) values
    ('owner_1', '${ISI}', 'owner', 'owner@unify.tn', 'Owner'),
    ('admin_1', '${ISI}', 'admin', 'a1@admin.isi.tn', 'Admin One'),
    ('psych_1', '${ISI}', 'psychologist', 'p1@isi.utm.tn', 'Amira Ben Ali'),
    ('psych_2', '${ISI}', 'psychologist', 'p2@isi.utm.tn', 'Karim Jaziri'),
    ('psych_3', '${ENIT}', 'psychologist', 'p3@enit.utm.tn', 'Leila Haddad'),
    ('student_1', '${ISI}', 'student', 'yasmine@isi.utm.tn', 'Yasmine Ben Salah'),
    ('student_2', '${ISI}', 'student', 'sami.t@isi.utm.tn', null),
    ('student_3', '${ENIT}', 'student', 'nour@enit.utm.tn', 'Nour Gharbi'),
    ('club_1', '${ISI}', 'club', 'club@gmail.com', 'Robotics Club');
`);
const user = (sub, sql, params) => as('authenticated', { sub }, sql, params);
const one = (r) => r.rows?.[0];
const value = (r, key) => r.rows?.[0]?.[key];

/** Writes check-ins directly (as the database owner) N days ago, like past days would be. */
async function seed(student, days) {
  for (const [ago, mood, sleep, stress] of days) {
    await db.query(
      `insert into health_checkins (user_id, day, mood, sleep, stress)
       values ($1, current_date - $2::int, $3, $4, $5)
       on conflict (user_id, day) do update set mood = excluded.mood, sleep = excluded.sleep, stress = excluded.stress`,
      [student, ago, mood, sleep, stress],
    );
  }
}

// ── Defaults ─────────────────────────────────────────────────────────────────
let r = await user('psych_1', 'select get_care_settings() as s');
let settings = value(r, 's');
check('every university starts with gentle placeholder thresholds',
  settings?.thresholds?.window_days === 7 && settings.thresholds.mood_at_most === 2 && settings.thresholds.mood_days === 4,
  JSON.stringify(r));
check('the care settings carry no campus-trends switch', settings !== undefined && !('share_aggregates' in settings), JSON.stringify(settings));

// ── Check-ins ────────────────────────────────────────────────────────────────
r = await user('student_1', 'select save_checkin(current_date, 4, 3, 2) as c');
check('a student saves today\'s check-in', value(r, 'c')?.mood === 4, r.error);
r = await user('student_1', 'select save_checkin(current_date, 3, 3, 3) as c');
check('saving again the same day changes it', value(r, 'c')?.mood === 3, r.error);
r = await user('student_1', 'select count(*)::int as n from health_checkins');
check('there is one check-in per day', value(r, 'n') === 1, JSON.stringify(r));
r = await user('student_1', 'select save_checkin(current_date - 3, 3, 3, 3)');
check('older days cannot be written', r.error?.includes('day_out_of_range'), r.error);
r = await user('student_1', 'select save_checkin(current_date, 6, 3, 3)');
check('answers stay on the 1 to 5 scale', r.error?.includes('invalid_input'), r.error);
for (const who of ['psych_1', 'admin_1', 'owner_1', 'club_1']) {
  r = await user(who, 'select save_checkin(current_date, 3, 3, 3)');
  check(`${who.replace('_1', '')} accounts cannot check in`, r.error?.includes('not_allowed'), r.error);
}

await seed('student_2', [[1, 1, 2, 5], [2, 2, 2, 4], [3, 1, 1, 5], [4, 2, 3, 4], [5, 2, 2, 4]]);
await seed('student_3', [[1, 1, 1, 5], [2, 1, 1, 5], [3, 1, 1, 5], [4, 1, 1, 5]]);

r = await user('student_2', 'select count(*)::int as n from health_checkins');
check('a student reads only their own check-ins', value(r, 'n') === 5, JSON.stringify(r));
for (const who of ['admin_1', 'owner_1', 'psych_1']) {
  r = await user(who, 'select count(*)::int as n from health_checkins');
  check(`${who.replace('_1', '')}: zero check-in rows, even though there are some`, value(r, 'n') === 0, JSON.stringify(r));
  r = await user(who, 'select count(*)::int as n from health_consent');
  check(`${who.replace('_1', '')}: zero consent rows`, value(r, 'n') === 0, JSON.stringify(r));
}
r = await as('anon', {}, 'select count(*)::int as n from health_checkins');
check('signed-out visitors cannot read check-ins', r.error?.includes('permission denied') || value(r, 'n') === 0, JSON.stringify(r));
for (const table of ['psych_flags', 'care_outreach', 'care_slots', 'care_events', 'burnout_thresholds', 'care_settings']) {
  r = await user('admin_1', `select count(*) from ${table}`);
  check(`admins cannot read ${table}`, r.error?.includes('permission denied'), JSON.stringify(r));
}
for (const call of ['care_flags()', "care_flag('00000000-0000-0000-0000-000000000000')", 'get_care_settings()', 'my_health_sharing()', 'care_appointments()']) {
  r = await user('admin_1', `select ${call}`);
  check(`admins cannot call ${call.split('(')[0]}`, /not_allowed|flag_not_found/.test(r.error ?? ''), r.error);
  r = await user('owner_1', `select ${call}`);
  check(`the owner cannot call ${call.split('(')[0]}`, /not_allowed|flag_not_found/.test(r.error ?? ''), r.error);
}

// ── Sharing and the threshold ────────────────────────────────────────────────
r = await user('psych_1', 'select care_flags() as f');
check('a student who isn\'t sharing never appears, however hard their week', value(r, 'f')?.length === 0, JSON.stringify(r));
r = await user('student_2', "select set_health_sharing(true, null, 1, 'en') as s");
check('sharing needs the name the care team will see', r.error?.includes('name_required'), r.error);
r = await user('student_2', "select set_health_sharing(true, 'Sami Trabelsi', 1, 'fr') as s");
check('a student turns sharing on with their name', value(r, 's')?.sharing === true, r.error);
r = await user('psych_1', 'select care_flags() as f');
let flags = value(r, 'f') ?? [];
check('turning sharing on checks recent days at once: the student appears by name',
  flags.length === 1 && flags[0].name === 'Sami Trabelsi', JSON.stringify(r));
check('the summary counts the hard days and names the condition',
  flags[0]?.summary?.low_mood_days === 5 && flags[0]?.summary?.rules?.includes('mood') && flags[0]?.summary?.checkins === 5,
  JSON.stringify(flags[0]?.summary));
const sami = flags[0]?.id;
r = await user('psych_3', 'select care_flags() as f');
check('psychologists at another university see nothing', value(r, 'f')?.length === 0, JSON.stringify(r));
r = await user('student_3', "select set_health_sharing(true, null, 1, 'ar') as s");
r = await user('psych_3', 'select care_flags() as f');
check('their own sharing students do appear to them', value(r, 'f')?.length === 1 && value(r, 'f')[0].name === 'Nour Gharbi', JSON.stringify(r));

await seed('student_2', [[0, 1, 1, 5]]);
r = await db.query("select count(*)::int as n from psych_flags where student_id = 'student_2'");
check('one open case per student, however many hard days follow', r.rows[0].n === 1, JSON.stringify(r.rows));

r = await user('psych_1', 'select care_flag($1) as f', [sami]);
let flag = value(r, 'f');
check('the case shows name, email and the last weeks of check-ins',
  flag?.student?.email === 'sami.t@isi.utm.tn' && flag?.days?.length === 6, r.error ?? JSON.stringify(flag?.days));
await user('psych_1', 'select care_flag($1) as f', [sami]);
r = await user('student_2', 'select my_health_sharing() as s');
let mine = value(r, 's');
const actions = (mine?.history ?? []).map((h) => h.action);
check('the student can see that their summary was shared and opened',
  actions.includes('flag.raised') && actions.includes('flag.viewed') && actions.includes('sharing.on'), actions.join(', '));
check('…by whom', mine?.history?.find((h) => h.action === 'flag.viewed')?.by === 'Amira Ben Ali', JSON.stringify(mine?.history));
check('opening a case twice in a day is logged once', actions.filter((a) => a === 'flag.viewed').length === 1, actions.join(', '));

r = await user('psych_1', 'select take_care_flag($1)', [sami]);
check('a psychologist takes the case', !r.error, r.error);
r = await user('psych_2', 'select care_flags() as f');
check('then it leaves the other psychologists\' lists', value(r, 'f')?.length === 0, JSON.stringify(r));
r = await user('psych_2', 'select care_flag($1) as f', [sami]);
check('…and they cannot open it', r.error?.includes('flag_not_found'), r.error);

// ── Reaching out and booking ─────────────────────────────────────────────────
const slots = JSON.stringify([
  { starts_at: new Date(Date.now() + 2 * 86400e3).toISOString(), minutes: 30, mode: 'in_person', place: 'Block B, room 12' },
  { starts_at: new Date(Date.now() + 3 * 86400e3).toISOString(), minutes: 45, mode: 'online', place: null },
]);
r = await user('psych_1', 'select send_care_outreach($1, $2, $3::jsonb) as id', [sami, '', slots]);
check('a message is required', r.error?.includes('invalid_input'), r.error);
r = await user('psych_1', 'select send_care_outreach($1, $2, $3::jsonb) as id',
  [sami, 'Hi Sami', JSON.stringify([{ starts_at: new Date(Date.now() - 3600e3).toISOString(), mode: 'online' }])]);
check('times must be in the future', r.error?.includes('slot_in_past'), r.error);
r = await user('psych_1', 'select send_care_outreach($1, $2, $3::jsonb) as id',
  [sami, 'Hi Sami', JSON.stringify([{ starts_at: new Date(Date.now() + 86400e3).toISOString(), mode: 'teleport' }])]);
check('only in person or online', r.error?.includes('invalid_input'), r.error);
r = await user('psych_1', 'select send_care_outreach($1, $2, $3::jsonb) as id', [sami, 'Hi Sami, it\'s Amira from the wellbeing service.', slots]);
const offer = value(r, 'id');
check('the psychologist reaches out with two times', !!offer, r.error);
r = await user('psych_1', 'select send_care_outreach($1, $2, $3::jsonb) as id', [sami, 'Again', slots]);
check('one unanswered offer at a time', r.error?.includes('outreach_pending'), r.error);
r = await user('student_2', 'select my_health_sharing() as s');
mine = value(r, 's');
check('the student sees who reached out and the times offered',
  mine?.outreach?.[0]?.from_name === 'Amira Ben Ali' && mine.outreach[0].slots.length === 2, JSON.stringify(mine?.outreach));
r = await user('student_1', 'select respond_to_care_outreach($1, null, null)', [offer]);
check('nobody else can answer it', r.error?.includes('outreach_not_found'), r.error);
const slot = mine?.outreach?.[0]?.slots?.[0]?.id;
r = await user('student_2', 'select respond_to_care_outreach($1, $2, $3) as s', [offer, slot, 'See you then']);
check('the student books a time', value(r, 's')?.outreach?.[0]?.status === 'booked', r.error);
r = await user('student_2', 'select respond_to_care_outreach($1, null, null)', [offer]);
check('an answered offer stays answered', r.error?.includes('outreach_closed'), r.error);
r = await user('psych_1', 'select care_appointments() as a');
check('the booked chat appears in the psychologist\'s appointments', value(r, 'a')?.[0]?.name === 'Sami Trabelsi', JSON.stringify(r));
r = await user('psych_2', 'select care_appointments() as a');
check('…and only theirs', value(r, 'a')?.length === 0, JSON.stringify(r));
r = await user('student_2', 'select cancel_care_booking($1, $2)', [offer, 'Exam moved']);
check('the student can cancel a booked chat', !r.error, r.error);
r = await user('psych_1', 'select care_flag($1) as f', [sami]);
flag = value(r, 'f');
check('the psychologist sees who cancelled and why',
  flag?.outreach?.[0]?.status === 'cancelled' && flag.outreach[0].cancelled_by === 'student' && flag.outreach[0].cancel_note === 'Exam moved',
  JSON.stringify(flag?.outreach?.[0]));
r = await user('psych_1', 'select send_care_outreach($1, $2, $3::jsonb) as id', [sami, 'New times', slots]);
const second = value(r, 'id');
r = await user('student_2', 'select respond_to_care_outreach($1, null, $2) as s', [second, 'Thanks, I\'m doing better']);
check('the student can say not now, with a reply', value(r, 's')?.outreach?.[0]?.status === 'declined', r.error);

r = await user('psych_1', 'select save_care_note($1, $2)', [sami, 'Exams. Offered times twice.']);
check('the psychologist keeps a private note', !r.error, r.error);
r = await user('student_2', 'select my_health_sharing()::text as s');
check('the student never receives the psychologist\'s note', !value(r, 's')?.includes('Offered times twice'), value(r, 's'));
r = await user('psych_1', "select close_care_flag($1, 'resolved', null)", [sami]);
check('the psychologist closes the case', !r.error, r.error);
r = await user('psych_1', 'select care_flags() as f');
check('closed cases leave the open list', value(r, 'f')?.length === 0, JSON.stringify(r));
r = await user('psych_1', 'select care_flags(true) as f');
check('…and stay in the closed list', value(r, 'f')?.length === 1, JSON.stringify(r));
await seed('student_2', [[0, 1, 1, 5]]);
r = await db.query("select count(*)::int as n from psych_flags where student_id = 'student_2' and status <> 'closed'");
check('after a case closes, the cooldown keeps it closed', r.rows[0].n === 0, JSON.stringify(r.rows));

// ── The psychologists own the rule ───────────────────────────────────────────
const rule = (o) => {
  const t = { window: 10, moodOn: true, mood: 2, moodDays: 3, sleepOn: true, sleep: 2, sleepDays: 5, stressOn: true, stress: 4, stressDays: 5, cooldown: 14, ...o };
  return [t.window, t.moodOn, t.mood, t.moodDays, t.sleepOn, t.sleep, t.sleepDays, t.stressOn, t.stress, t.stressDays, t.cooldown];
};
const updateSql = 'select update_burnout_thresholds($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) as s';
r = await user('student_1', updateSql, rule({}));
check('students cannot change the rule', r.error?.includes('not_allowed'), r.error);
r = await user('admin_1', updateSql, rule({}));
check('admins cannot change the rule', r.error?.includes('not_allowed'), r.error);
r = await user('psych_1', updateSql, rule({ moodDays: 12 }));
check('a condition cannot need more days than the window', r.error?.includes('invalid_input'), r.error);
r = await user('psych_1', updateSql, rule({ moodOn: false, sleepOn: false, stressOn: false }));
check('at least one condition stays on', r.error?.includes('invalid_input'), r.error);
r = await user('psych_1', updateSql, rule({}));
check('a psychologist changes the rule', value(r, 's')?.thresholds?.mood_days === 3 && value(r, 's')?.thresholds_updated_by === 'Amira Ben Ali', r.error);
r = await user('psych_3', 'select get_care_settings() as s');
check('each university keeps its own rule', value(r, 's')?.thresholds?.mood_days === 4, JSON.stringify(r));
r = await user('owner_1', "select details from audit_events where action = 'care.thresholds_updated'");
check('rule changes are on the audit trail (no personal data in them)', r.rows?.length === 1 && !JSON.stringify(r.rows).includes('student'), JSON.stringify(r));
r = await user('admin_1', "select count(*)::int as n from audit_events where action = 'care.thresholds_updated'");
check("a university's administration doesn't read the trail at all", value(r, 'n') === 0, JSON.stringify(r));

// The new rule applies from the next check-in: student_1 is sharing with three low days.
r = await user('student_1', "select set_health_sharing(true, null, 1, 'en') as s");
check('a student with a name on file turns sharing on directly', value(r, 's')?.sharing === true, r.error);
await seed('student_1', [[1, 2, 3, 3], [2, 2, 3, 3]]);
r = await user('psych_1', 'select care_flags() as f');
check('two low days: not raised', value(r, 'f')?.length === 0, JSON.stringify(r));
r = await user('student_1', 'select save_checkin(current_date, 1, 3, 3)');
r = await user('psych_1', 'select care_flags() as f');
flags = value(r, 'f') ?? [];
check('the third low day meets the psychologist\'s new rule', flags.length === 1 && flags[0].name === 'Yasmine Ben Salah', JSON.stringify(r));
const yasmine = flags[0]?.id;

// ── Turning sharing off ──────────────────────────────────────────────────────
r = await user('psych_1', 'select send_care_outreach($1, $2, $3::jsonb) as id', [yasmine, 'Hello Yasmine', slots]);
const yOffer = value(r, 'id');
r = await user('student_1', 'select my_health_sharing() as s');
const ySlot = value(r, 's')?.outreach?.[0]?.slots?.[1]?.id;
r = await user('student_1', 'select respond_to_care_outreach($1, $2, null)', [yOffer, ySlot]);
check('the student books a chat', !r.error, r.error);
r = await user('student_1', 'select set_health_sharing(false) as s');
check('the student turns sharing off', value(r, 's')?.sharing === false, r.error);
r = await user('psych_1', 'select care_flags() as f');
check('they leave the psychologist\'s list at once', value(r, 'f')?.length === 0, JSON.stringify(r));
r = await user('psych_1', 'select care_flags(true) as f');
check('…closed cases included', !(value(r, 'f') ?? []).some((f) => f.id === yasmine), JSON.stringify(r));
r = await user('psych_1', 'select care_flag($1)', [yasmine]);
check('the case cannot be opened any more', r.error?.includes('flag_not_found'), r.error);
r = await db.query('select status, close_reason, summary from psych_flags where id = $1', [yasmine]);
check('the case closes and its summary is erased',
  r.rows[0]?.status === 'closed' && r.rows[0]?.close_reason === 'sharing_off' && r.rows[0]?.summary === null, JSON.stringify(r.rows));
r = await user('psych_1', 'select care_appointments() as a');
check('a chat the student booked stays booked', value(r, 'a')?.length === 1, JSON.stringify(r));
r = await user('student_1', 'select my_health_sharing() as s');
check('…and the student still sees it', value(r, 's')?.outreach?.[0]?.status === 'booked', JSON.stringify(value(r, 's')?.outreach));

// Unanswered offers are withdrawn when sharing stops.
r = await user('psych_3', 'select care_flags() as f');
const nour = value(r, 'f')?.[0]?.id;
r = await user('psych_3', 'select send_care_outreach($1, $2, $3::jsonb) as id', [nour, 'Hi Nour', slots]);
const nOffer = value(r, 'id');
await user('student_3', 'select set_health_sharing(false)');
r = await db.query('select status from care_outreach where id = $1', [nOffer]);
check('an unanswered offer is withdrawn when sharing stops', r.rows[0]?.status === 'withdrawn', JSON.stringify(r.rows));
r = await user('student_3', 'select my_health_sharing() as s');
check('…and disappears from the student\'s screen', value(r, 's')?.outreach?.length === 0, JSON.stringify(value(r, 's')?.outreach));

// ── Deleting everything ──────────────────────────────────────────────────────
r = await user('student_2', 'select delete_my_health_data()');
check('a student deletes all their check-ins', !r.error, r.error);
r = await user('student_2', 'select count(*)::int as n from health_checkins');
check('…they are gone', value(r, 'n') === 0, JSON.stringify(r));
r = await user('student_2', 'select my_health_sharing() as s');
check('…sharing is off and the history says so',
  value(r, 's')?.sharing === false && value(r, 's')?.history?.[0]?.action === 'health.deleted', JSON.stringify(value(r, 's')?.history?.[0]));
r = await db.query("select count(*)::int as n from psych_flags where student_id = 'student_2' and summary is not null");
check('…and no summary survives', r.rows[0].n === 0, JSON.stringify(r.rows));

// ── Trails ───────────────────────────────────────────────────────────────────
r = await db.query('update care_events set action = $1 where id = (select min(id) from care_events)', ['flag.edited']).catch((e) => ({ error: e.message }));
check('the care trail is append-only', r.error?.includes('append-only'), JSON.stringify(r));
r = await user('admin_1', "select count(*)::int as n from audit_events where action ~ '(flag|sharing|outreach|booking|health|checkin)'");
check('nothing about a student\'s health reaches the audit trail admins read', value(r, 'n') === 0, JSON.stringify(r));

// ── The service students can contact ─────────────────────────────────────────
const serviceSql = 'select update_care_service($1, $2, $3, $4, $5) as s';
r = await user('psych_1', serviceSql, ['Wellbeing service', 'Block A, ground floor', 'Mon–Fri 9:00–16:00', 'not an email', null]);
check('service email is checked', r.error?.includes('invalid_input'), r.error);
r = await user('psych_1', serviceSql, ['Wellbeing service', 'Block A, ground floor', 'Mon–Fri 9:00–16:00', 'Ecoute@ISI.utm.tn', '+216 71 000 000']);
check('psychologists set the service details', value(r, 's')?.service?.email === 'ecoute@isi.utm.tn', r.error);
r = await user('student_1', 'select my_health_sharing() as s');
check('students see them', value(r, 's')?.service?.place === 'Block A, ground floor', JSON.stringify(value(r, 's')?.service));

// ── No campus trends: admins never see health numbers, not even anonymous ones ─
// The owner said no on 2026-11-28 (migration 20261202000100_no_campus_trends.sql).
for (const who of ['admin_1', 'owner_1', 'psych_1']) {
  r = await user(who, 'select campus_wellbeing() as w');
  check(`${who.replace('_1', '')}: there is no campus-trends function to call`, /does not exist/.test(r.error ?? ''), r.error);
}
r = await db.query("select count(*)::int as n from information_schema.columns where table_schema = 'public' and table_name = 'care_settings' and column_name = 'share_aggregates'");
check('the care team has no switch that would share trends', value(r, 'n') === 0, JSON.stringify(r.rows));
r = await user('psych_1', 'select update_care_service($1, $2, $3, $4, $5, $6) as s', ['Wellbeing service', null, null, null, null, true]);
check('the service details no longer take a trends switch', /does not exist/.test(r.error ?? ''), r.error);

// Every function a signed-in person can call that reads a health table, directly or through
// another function, refuses admins and the owner, given the ids of real cases, offers and
// times. The list comes from the database catalog, so a function added later is swept too.
const HEALTH_TABLES = ['health_checkins', 'health_consent', 'psych_flags', 'care_outreach', 'care_slots', 'care_events', 'burnout_thresholds', 'care_settings'];
const { rows: functions } = await db.query(`
  select p.proname as name, p.prosrc as src, coalesce(p.proargnames, '{}') as arg_names,
         array(select format_type(t, null) from unnest(p.proargtypes) t) as arg_types,
         n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute') as callable
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'app')`);
const readsHealth = new Set(functions.filter((f) => HEALTH_TABLES.some((table) => f.src.includes(table))).map((f) => f.name));
for (let grew = true; grew; ) {
  grew = false;
  for (const f of functions) {
    if (!readsHealth.has(f.name) && [...readsHealth].some((name) => f.src.includes(`${name}(`))) {
      readsHealth.add(f.name);
      grew = true;
    }
  }
}
const exposed = functions.filter((f) => f.callable && readsHealth.has(f.name));
check('the sweep finds the health functions people can call', exposed.length >= 17, exposed.map((f) => f.name).join(', '));
const ids = {
  flag: value(await db.query('select id from psych_flags order by raised_at limit 1'), 'id'),
  outreach: value(await db.query('select id from care_outreach order by created_at limit 1'), 'id'),
  slot: value(await db.query('select id from care_slots limit 1'), 'id'),
};
check('the sweep has a real case, offer and time to try', Boolean(ids.flag && ids.outreach && ids.slot), JSON.stringify(ids));
for (const f of exposed) {
  const params = f.arg_types.map((type, i) => {
    const name = f.arg_names[i] ?? '';
    if (type !== 'uuid') return null;
    return name.includes('outreach') ? ids.outreach : name.includes('slot') ? ids.slot : ids.flag;
  });
  const call = `select public.${f.name}(${f.arg_types.map((type, i) => `$${i + 1}::${type}`).join(', ')}) as x`;
  for (const who of ['admin_1', 'owner_1']) {
    r = await user(who, call, params);
    check(`${who === 'admin_1' ? 'admins' : 'the owner'}: ${f.name}() gives nothing`, /not_allowed|_not_found/.test(r.error ?? ''), r.error ?? JSON.stringify(r.rows));
  }
}
r = await db.query(`select count(*)::int as n from pg_views where schemaname = 'public' and definition ~ '${HEALTH_TABLES.join('|')}'`);
check('no view reads a health table', value(r, 'n') === 0, JSON.stringify(r.rows));

// ── Paused accounts ──────────────────────────────────────────────────────────
await db.exec("update user_profiles set status = 'suspended' where id = 'psych_1'");
r = await user('psych_1', 'select care_flags() as f');
check('a paused psychologist loses access at once', r.error?.includes('not_allowed'), r.error);

done();
