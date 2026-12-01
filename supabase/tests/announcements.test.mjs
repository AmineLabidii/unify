// Announcements: administration news with flags, club events, following, post-moderation.
// Run: npm run test:db
import { createChecks, createDatabase } from './harness.mjs';

const { db, as } = await createDatabase();
const { check, done } = createChecks();

const ISI = '00000000-0000-0000-0000-000000000001';
const ENIT = '00000000-0000-0000-0000-000000000002';
const ROBOTICS = '00000000-0000-0000-0000-0000000000c1';
const THEATRE = '00000000-0000-0000-0000-0000000000c2';
const ENIT_CLUB = '00000000-0000-0000-0000-0000000000c3';
await db.exec(`
  insert into universities (id, slug, name) values ('${ISI}', 'isi', 'ISI'), ('${ENIT}', 'enit', 'ENIT');
  insert into clubs (id, university_id, name) values
    ('${ROBOTICS}', '${ISI}', 'Robotics Club'), ('${THEATRE}', '${ISI}', 'Theatre Club'), ('${ENIT_CLUB}', '${ENIT}', 'ENIT Chess');
  insert into user_profiles (id, university_id, role, email, club_id) values
    ('owner_1', '${ISI}', 'owner', 'owner@unify.tn', null),
    ('admin_1', '${ISI}', 'admin', 'a1@admin.isi.tn', null),
    ('admin_enit', '${ENIT}', 'admin', 'a@admin.enit.tn', null),
    ('club_robotics', '${ISI}', 'club', 'robotics@gmail.com', '${ROBOTICS}'),
    ('club_theatre', '${ISI}', 'club', 'theatre@gmail.com', '${THEATRE}'),
    ('student_1', '${ISI}', 'student', 's1@isi.utm.tn', null),
    ('student_2', '${ISI}', 'student', 's2@isi.utm.tn', null),
    ('student_enit', '${ENIT}', 'student', 'e@enit.utm.tn', null),
    ('psych_1', '${ISI}', 'psychologist', 'p@isi.utm.tn', null);
`);
const user = (sub, sql, params) => as('authenticated', { sub }, sql, params);
const value = (r, key) => r.rows?.[0]?.[key];
const create = 'select create_announcement($1, $2, $3, $4, $5::timestamptz, $6::timestamptz, $7, $8, $9) as id';
const soon = new Date(Date.now() + 3 * 86400e3).toISOString();

let r = await user('admin_1', create, ['Exam timetable is out', 'Check the student portal.', 'important', null, null, null, null, false, null]);
const news = value(r, 'id');
check('an admin posts news with a flag', !!news, r.error);
r = await user('admin_1', create, ['No flag here', 'Body', null, null, null, null, null, false, null]);
check('administration news needs a flag', r.error?.includes('invalid_input'), r.error);
r = await user('club_robotics', create, ['Robotics hackathon', '48 hours of building.', null, 'hackathon', soon, null, 'Lab 3', false, 'https://example.org/signup']);
const hackathon = value(r, 'id');
check('a club posts an event', !!hackathon, r.error);
r = await user('club_robotics', create, ['No category', 'Body', null, null, soon, null, null, false, null]);
check('club events need a category', r.error?.includes('invalid_input'), r.error);
r = await user('club_robotics', create, ['Bad link', 'Body', null, 'talk', soon, null, null, false, 'javascript:alert(1)']);
check('links must be web addresses', r.error?.includes('invalid_input'), r.error);
r = await user('club_robotics', 'select stream, club_id, flag from announcements where id = $1', [hackathon]);
check('a club post lands in the club stream, for its own club', value(r, 'stream') === 'club' && value(r, 'club_id') === ROBOTICS && value(r, 'flag') === null, JSON.stringify(r));
for (const who of ['student_1', 'psych_1']) {
  r = await user(who, create, ['Hello everyone', 'Body', 'info', 'talk', null, null, null, false, null]);
  check(`${who.split('_')[0]} accounts cannot post`, r.error?.includes('not_allowed'), r.error);
}
r = await user('student_1', 'insert into announcements (university_id, stream, author_id, title, body, flag) values ($1, $2, $3, $4, $5, $6)', [ISI, 'admin', 'student_1', 'Fake news', 'Body', 'important']);
check('nobody writes to the table directly', r.error?.includes('permission denied'), r.error);

r = await user('student_1', 'select count(*)::int as n from announcements');
check('students read their university\'s posts', value(r, 'n') === 2, JSON.stringify(r));
r = await user('student_enit', 'select count(*)::int as n from announcements');
check('…and not other universities\'', value(r, 'n') === 0, JSON.stringify(r));
r = await as('anon', {}, 'select count(*)::int as n from announcements');
check('signed-out visitors read nothing', r.error?.includes('permission denied') || value(r, 'n') === 0, JSON.stringify(r));

r = await user('club_theatre', 'select update_announcement($1, $2, $3)', [hackathon, 'Hijacked', 'Body']);
check('a club cannot edit another club\'s post', r.error?.includes('not_found'), r.error);
r = await user('club_robotics', 'select update_announcement($1, $2, $3, null, $4, $5::timestamptz, null, $6, false, null)', [hackathon, 'Robotics hackathon, 2nd edition', '48 hours.', 'hackathon', soon, 'Lab 3']);
check('the author edits their post', !r.error, r.error);

// Post-moderation: the owner (the Unify team) moderates; a university's administration doesn't.
r = await user('owner_1', 'select moderate_announcement($1, true, null)', [hackathon]);
check('hiding a post needs a reason', r.error?.includes('note_required'), r.error);
r = await user('admin_1', 'select moderate_announcement($1, true, $2)', [hackathon, 'Spam']);
check("the university's administration cannot moderate", r.error?.includes('not_found'), r.error);
r = await user('admin_enit', 'select moderate_announcement($1, true, $2)', [hackathon, 'Spam']);
check('nor can another university\'s administration', r.error?.includes('not_found'), r.error);
r = await user('owner_1', 'select moderate_announcement($1, true, $2)', [hackathon, 'The sign-up link is broken']);
check('the owner hides a post with a reason', !r.error, r.error);
r = await user('student_1', 'select count(*)::int as n from announcements where id = $1', [hackathon]);
check('students no longer see a hidden post', value(r, 'n') === 0, JSON.stringify(r));
r = await user('admin_1', 'select count(*)::int as n from announcements where id = $1', [hackathon]);
check("the administration doesn't see a club's hidden post", value(r, 'n') === 0, JSON.stringify(r));
r = await user('club_robotics', 'select status, hidden_reason from announcements where id = $1', [hackathon]);
check('the club still sees it, with the reason', value(r, 'status') === 'hidden' && value(r, 'hidden_reason') === 'The sign-up link is broken', JSON.stringify(r));
r = await user('owner_1', "select action from audit_events where target_id = $1 order by id", [hackathon]);
check('posting, editing and hiding are audited', JSON.stringify(r.rows?.map((x) => x.action)) === JSON.stringify(['announcement.published', 'announcement.edited', 'announcement.hidden']), JSON.stringify(r.rows));
r = await user('admin_1', 'select count(*)::int as n from audit_events');
check("the administration doesn't read the audit trail", value(r, 'n') === 0, JSON.stringify(r));
r = await user('owner_1', 'select moderate_announcement($1, false, null)', [hackathon]);
r = await user('student_1', 'select count(*)::int as n from announcements where id = $1', [hackathon]);
check('a restored post is visible again', value(r, 'n') === 1, JSON.stringify(r));
r = await user('owner_1', 'select moderate_announcement($1, true, $2)', [news, 'Wrong date']);
r = await user('admin_1', 'select status from announcements where id = $1', [news]);
check('the administration still sees its own stream when the owner hides a post', value(r, 'status') === 'hidden', JSON.stringify(r));
r = await user('owner_1', 'select moderate_announcement($1, false, null)', [news]);

// Following.
r = await user('student_1', 'insert into club_follows (student_id, club_id) values ($1, $2)', ['student_1', ROBOTICS]);
check('a student follows a club', !r.error, r.error);
r = await user('student_1', 'insert into club_follows (student_id, club_id) values ($1, $2)', ['student_2', THEATRE]);
check('nobody follows on someone else\'s behalf', r.error?.includes('row-level security'), r.error);
r = await user('student_1', 'insert into club_follows (student_id, club_id) values ($1, $2)', ['student_1', ENIT_CLUB]);
check('clubs of other universities cannot be followed', r.error?.includes('row-level security'), r.error);
r = await user('club_theatre', 'insert into club_follows (student_id, club_id) values ($1, $2)', ['club_theatre', ROBOTICS]);
check('only students follow clubs', r.error?.includes('row-level security'), r.error);
r = await user('student_2', 'select list_clubs() as c');
let clubs = value(r, 'c') ?? [];
check('the club directory shows follower counts and upcoming events',
  clubs.length === 2 && clubs.find((c) => c.name === 'Robotics Club')?.followers === 1 && clubs.find((c) => c.name === 'Robotics Club')?.upcoming === 1,
  JSON.stringify(clubs));
check('…and whether you follow', clubs.every((c) => c.following === false), JSON.stringify(clubs));
r = await user('student_2', 'select count(*)::int as n from club_follows');
check('who follows whom stays private', value(r, 'n') === 0, JSON.stringify(r));
r = await user('student_1', 'delete from club_follows where club_id = $1', [ROBOTICS]);
r = await user('student_1', 'select count(*)::int as n from club_follows');
check('a student unfollows', value(r, 'n') === 0, JSON.stringify(r));

r = await user('club_robotics', 'select update_my_club($1)', ['We build robots on Wednesdays.']);
check('a club edits its description', !r.error, r.error);
r = await user('student_1', "select description from clubs where id = $1", [ROBOTICS]);
check('students read it', value(r, 'description') === 'We build robots on Wednesdays.', JSON.stringify(r));

r = await user('club_theatre', 'select delete_announcement($1)', [news]);
check('a club cannot delete the administration\'s news', r.error?.includes('not_found'), r.error);
r = await user('admin_1', 'select delete_announcement($1)', [news]);
check('the author deletes their post', !r.error, r.error);

await db.exec("update user_profiles set status = 'suspended' where id = 'club_robotics'");
r = await user('club_robotics', create, ['Still posting?', 'Body', null, 'talk', soon, null, null, false, null]);
check('a paused club account cannot post', r.error?.includes('not_allowed'), r.error);

done();
