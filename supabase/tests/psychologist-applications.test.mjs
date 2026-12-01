// Psychologists apply for an account like clubs and administration do (the owner's request,
// 2026-11-30): any email address, credentials required, one open application per person, and
// approval makes a psychologist invitation that the first sign-in claims.
// Run: npm run test:db
import { createChecks, createDatabase } from './harness.mjs';

const { db, as } = await createDatabase();
const { check, done } = createChecks();

const ISI = '00000000-0000-0000-0000-000000000001';
const ENIT = '00000000-0000-0000-0000-000000000002';
await db.exec(`
  insert into universities (id, slug, name) values ('${ISI}', 'isi', 'ISI'), ('${ENIT}', 'enit', 'ENIT');
  insert into university_domains (domain, university_id, kind) values
    ('isi.utm.tn', '${ISI}', 'student'), ('admin.isi.tn', '${ISI}', 'staff'), ('enit.utm.tn', '${ENIT}', 'student');
  insert into user_profiles (id, university_id, role, email) values
    ('admin_isi', '${ISI}', 'admin', 'boss@admin.isi.tn'),
    ('admin_enit', '${ENIT}', 'admin', 'boss@admin.enit.tn'),
    ('owner_1', '${ISI}', 'owner', 'owner@unify.tn'),
    ('student_1', '${ISI}', 'student', 's1@isi.utm.tn');
`);

const anon = (sql, params) => as('anon', {}, sql, params);
const user = (sub, sql, params, email) => as('authenticated', { sub, email, role: 'authenticated' }, sql, params);
const apply = (email, { centre = 'Centre Espoir', proof = 'Registered clinical psychologist, licence 2019-0457', uni = ISI } = {}) =>
  anon(
    `select submit_application('psychologist', $1, $2, 'Dr. Leila Ben Salah', $3, 'Clinical psychologist',
       'Eight years with students: anxiety, exam stress and burnout. Arabic, French and English.', $4, null) as r`,
    [uni, centre, email, proof],
  );

let r = await apply('leila.bensalah@gmail.com');
check('a psychologist applies with any email address', r.rows?.[0]?.r?.status === 'pending', r.error);
const leila = r.rows?.[0]?.r?.id;

r = await apply('karim@centre-espoir.tn', { proof: '' });
check('credentials are required', r.error?.includes('credentials_required'), r.error);
r = await apply('karim@centre-espoir.tn', { proof: 'trust me' });
check('a few words are not credentials', r.error?.includes('credentials_required'), r.error);
r = await apply('karim@centre-espoir.tn');
check('a colleague from the same centre applies too', r.rows?.[0]?.r?.status === 'pending', r.error);
const karim = r.rows?.[0]?.r?.id;
r = await apply('Leila.BenSalah@gmail.com', { centre: 'Another centre' });
check('one open application per person', r.error?.includes('duplicate_application'), r.error);
r = await apply('leila.bensalah@gmail.com', { uni: ENIT });
check('the same person may apply at another university', r.rows?.[0]?.r?.status === 'pending', r.error);

r = await user('owner_1', "select kind::text, organization_name, proof from account_applications where id = $1", [leila]);
check('the owner reads the application and its credentials',
  r.rows?.[0]?.kind === 'psychologist' && r.rows?.[0]?.proof?.includes('licence'), JSON.stringify(r));
r = await user('admin_isi', 'select count(*)::int as n from account_applications where id = $1', [leila]);
check("the university's administration cannot see it (the owner decides)", r.rows?.[0]?.n === 0, JSON.stringify(r));
r = await user('admin_isi', "select review_application($1, 'approved') as r", [leila]);
check('and cannot approve it', r.error?.includes('not_allowed'), r.error);
r = await user('admin_enit', "select review_application($1, 'approved') as r", [leila]);
check("nor can another university's administration", r.error?.includes('not_allowed'), r.error);

r = await user('owner_1', "select review_application($1, 'approved') as r", [leila]);
check('the owner approves it', r.rows?.[0]?.r?.status === 'approved', r.error);
r = await db.query("select role::text, display_name, university_id from account_invitations where email = 'leila.bensalah@gmail.com' and status = 'approved'");
check('approval makes a psychologist invitation in their name',
  r.rows?.[0]?.role === 'psychologist' && r.rows?.[0]?.display_name === 'Dr. Leila Ben Salah' && r.rows?.[0]?.university_id === ISI,
  JSON.stringify(r.rows));
r = await db.query("select count(*)::int as n from clubs");
check('no club is created for a psychologist', r.rows?.[0]?.n === 0);

r = await user('user_leila', 'select ensure_my_profile() as p', [], 'leila.bensalah@gmail.com');
check('their first sign-in makes them a psychologist at that university',
  r.rows?.[0]?.p?.role === 'psychologist' && r.rows?.[0]?.p?.university?.id === ISI, r.error ?? JSON.stringify(r.rows));

r = await user('owner_1', "select review_application($1, 'rejected', 'We could not verify the licence number.') as r", [karim]);
check('the owner can turn one down, with a reason', r.rows?.[0]?.r?.status === 'rejected', r.error);
r = await anon('select get_application_status($1, $2) as s', [karim, 'karim@centre-espoir.tn']);
check('the applicant sees the decision and the reason',
  r.rows?.[0]?.s?.status === 'rejected' && /licence/.test(JSON.stringify(r.rows?.[0]?.s)), JSON.stringify(r));

r = await db.query("select action from audit_events where target_id = $1 order by id", [leila]);
check('submitting and approving are audited',
  r.rows.map((e) => e.action).join() === 'application.submitted,application.approved', JSON.stringify(r.rows));

// The other kinds still behave as before.
r = await anon(`select submit_application('club', $1, 'Robotics', 'Amira', 'robotics@gmail.com', 'President', 'We build robots and teach soldering every week.', null, null) as r`, [ISI]);
check('clubs still apply without credentials', r.rows?.[0]?.r?.status === 'pending', r.error);
r = await anon(`select submit_application('admin', $1, 'Student affairs', 'Sana', 'sana@gmail.com', 'Head', 'We run student affairs for the whole institute.', null, null) as r`, [ISI]);
check('administration still needs a staff address', r.error?.includes('staff_email_required'), r.error);

done();
