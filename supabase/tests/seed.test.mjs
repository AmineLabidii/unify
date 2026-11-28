// Demo data: supabase/seed/demo.sql fills every screen, keeps health private, and
// supabase/seed/remove-demo.sql takes it all out again.
// Run: npm run test:db
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createChecks, createDatabase } from './harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const seed = readFileSync(join(here, '..', 'seed', 'demo.sql'), 'utf8');
const remove = readFileSync(join(here, '..', 'seed', 'remove-demo.sql'), 'utf8');
const UNI = '00000000-0000-4000-8000-00000000d0d0';

const { db, as } = await createDatabase();
const { check, done } = createChecks();
const user = (sub, sql, params) => as('authenticated', { sub }, sql, params);
const value = (r, key) => r.rows?.[0]?.[key];
const count = async (sql) => (await db.query(sql)).rows[0].n;

let failed = null;
try {
  await db.exec(seed);
} catch (error) {
  failed = error.message;
}
check('the seed runs on a fresh database', failed === null, failed);

check('a university with student and staff domains',
  (await count(`select count(*)::int as n from university_domains where university_id = '${UNI}'`)) === 2);
check('four administration posts, one per flag',
  (await count("select count(distinct flag)::int as n from announcements where stream = 'admin'")) === 4);
check('five club posts, all upcoming events',
  (await count("select count(*)::int as n from announcements where stream = 'club' and starts_at > now()")) === 5);
check('lost and found, reports and study groups',
  (await count('select count(*)::int as n from lost_items')) === 4 &&
    (await count('select count(*)::int as n from maintenance_reports')) === 3 &&
    (await count('select count(*)::int as n from study_groups')) === 3);
check('group creators are members through the trigger',
  (await count("select count(*)::int as n from study_group_members m join study_groups g on g.id = m.group_id where m.student_id = g.creator_id")) === 3);
check('the rule raised cases for the two students who share and had a hard week',
  JSON.stringify((await db.query("select student_id from psych_flags where status = 'open' order by student_id")).rows.map((x) => x.student_id)) ===
    '["seed_demo_ines","seed_demo_sami"]');
check('the student who doesn\'t share never gets a case',
  (await count("select count(*)::int as n from psych_flags where student_id = 'seed_demo_mariem'")) === 0);

failed = null;
try {
  await db.exec(seed);
} catch (error) {
  failed = error.message;
}
check('running the seed twice says to remove it first', failed?.includes('remove-demo.sql'), failed);

// Real accounts join the demo university, as they would in a presentation.
await db.exec(`
  insert into user_profiles (id, university_id, role, email, real_name) values
    ('user_student', '${UNI}', 'student', 'amira+clerk_test@example.org', 'Amira'),
    ('user_psych', '${UNI}', 'psychologist', 'care+clerk_test@staff.example.org', 'Dr Ben Ali'),
    ('user_admin', '${UNI}', 'admin', 'admin+clerk_test@staff.example.org', 'Admin');
`);
let r = await user('user_student', 'select count(*)::int as n from announcements');
check('a student sees all nine posts', value(r, 'n') === 9, JSON.stringify(r));
r = await user('user_student', 'select list_clubs() as c');
check('…and the four clubs', value(r, 'c')?.length === 4, JSON.stringify(r));
r = await user('user_student', 'select list_study_groups() as g');
const groups = value(r, 'g') ?? [];
check('…and the study groups, without their contact until joining',
  groups.length === 3 && groups.every((g) => g.contact == null), JSON.stringify(r));
r = await user('user_student', 'select count(*)::int as n from health_checkins');
check('…but nobody else\'s check-ins', value(r, 'n') === 0, JSON.stringify(r));
r = await user('user_psych', 'select care_flags() as f');
check('a psychologist sees Sami and Ines by name',
  JSON.stringify((value(r, 'f') ?? []).map((f) => f.name).sort()) === '["Ines Mansouri","Sami Trabelsi"]', JSON.stringify(r));
r = await user('user_admin', 'select count(*)::int as n from psych_flags');
check('an admin cannot read cases', r.error?.includes('permission denied') || value(r, 'n') === 0, JSON.stringify(r));
r = await user('user_admin', 'select care_flags() as f');
check('…and cannot call the care functions', r.error?.includes('not_allowed'), r.error);

// They use the demo: follow, join, take a case and reach out.
const club = '00000000-0000-4000-8000-00000000c001';
await user('user_student', 'insert into club_follows (student_id, club_id) values ($1, $2)', ['user_student', club]);
const sql = groups.find((g) => g.title === 'SQL before the exam');
r = await user('user_student', 'select join_study_group($1)', [sql?.id]);
check('a real student joins a seeded group', !r.error, r.error);
const sami = (await db.query("select id from psych_flags where student_id = 'seed_demo_sami'")).rows[0].id;
await user('user_psych', 'select take_care_flag($1)', [sami]);
r = await user('user_psych', 'select send_care_outreach($1, $2, $3::jsonb) as id', [
  sami,
  'Hi Sami, would you like to talk this week?',
  JSON.stringify([{ starts_at: new Date(Date.now() + 2 * 86400e3).toISOString(), minutes: 30, mode: 'in_person', place: 'Block B, room 12' }]),
]);
check('a real psychologist reaches out to a seeded student', !r.error, r.error);

failed = null;
try {
  await db.exec(remove);
} catch (error) {
  failed = error.message;
}
check('the removal runs', failed === null, failed);
check('seeded people and their data are gone',
  (await count("select count(*)::int as n from user_profiles where id like 'seed\\_demo\\_%'")) === 0 &&
    (await count('select count(*)::int as n from health_checkins')) === 0 &&
    (await count('select count(*)::int as n from psych_flags')) === 0 &&
    (await count('select count(*)::int as n from care_outreach')) === 0 &&
    (await count("select count(*)::int as n from care_events where student_id like 'seed\\_demo\\_%'")) === 0);
check('posts, clubs, campus posts and groups are gone',
  (await count('select count(*)::int as n from announcements')) === 0 &&
    (await count('select count(*)::int as n from clubs')) === 0 &&
    (await count('select count(*)::int as n from club_follows')) === 0 &&
    (await count('select count(*)::int as n from lost_items')) === 0 &&
    (await count('select count(*)::int as n from study_groups')) === 0);
check('the university stays while real accounts use it',
  (await count(`select count(*)::int as n from universities where id = '${UNI}'`)) === 1 &&
    (await count("select count(*)::int as n from user_profiles where id like 'user\\_%'")) === 3);
check('the care trail is append-only again afterwards',
  (await db.query("select tgenabled from pg_trigger where tgname = 'care_events_append_only'")).rows[0]?.tgenabled === 'O');

await db.exec("delete from user_profiles where id like 'user\\_%'");
await db.exec(remove);
check('with no real accounts left, the university goes too',
  (await count(`select count(*)::int as n from universities where id = '${UNI}'`)) === 0 &&
    (await count("select count(*)::int as n from university_domains where domain like '%example.org'")) === 0);
await db.exec(seed);
check('and the seed can run again', (await count("select count(*)::int as n from user_profiles where id like 'seed\\_demo\\_%'")) === 11);

done();
