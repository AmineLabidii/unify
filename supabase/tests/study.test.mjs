// Study: resource folders, study groups, focus-timer settings.
// Run: npm run test:db
import { createChecks, createDatabase } from './harness.mjs';

const { db, as } = await createDatabase();
const { check, done } = createChecks();
const ISI = '00000000-0000-0000-0000-000000000001';
const ENIT = '00000000-0000-0000-0000-000000000002';
await db.exec(`
  insert into universities (id, slug, name) values ('${ISI}', 'isi', 'ISI'), ('${ENIT}', 'enit', 'ENIT');
  insert into user_profiles (id, university_id, role, email) values
    ('owner_1', '${ISI}', 'owner', 'owner@unify.tn'),
    ('admin_1', '${ISI}', 'admin', 'a@admin.isi.tn'), ('student_1', '${ISI}', 'student', 's1@isi.utm.tn'),
    ('student_2', '${ISI}', 'student', 's2@isi.utm.tn'), ('student_3', '${ISI}', 'student', 's3@isi.utm.tn'),
    ('student_enit', '${ENIT}', 'student', 'e@enit.utm.tn');
`);
const user = (sub, sql, params) => as('authenticated', { sub }, sql, params);
const value = (r, key) => r.rows?.[0]?.[key];

// Resources
let r = await user('student_1', "insert into resource_folders (name, subject, visibility) values ('Algorithms notes', 'Algorithms', 'public') returning id");
const shared = value(r, 'id');
r = await user('student_1', "insert into resource_folders (name) values ('My drafts') returning id");
const priv = value(r, 'id');
check('a student creates a public and a private folder', !!shared && !!priv, r.error);
r = await user('student_2', 'select name from resource_folders order by name');
check('others see public folders only', JSON.stringify(r.rows?.map((x) => x.name)) === '["Algorithms notes"]', JSON.stringify(r));
r = await user('student_enit', 'select count(*)::int as n from resource_folders');
check('…and only at their university', value(r, 'n') === 0, JSON.stringify(r));
const path = `${ISI}/${shared}/chapter-1.pdf`;
r = await user('student_1', 'insert into resources (folder_id, name, storage_path, mime_type, size_bytes) values ($1, $2, $3, $4, $5)', [shared, 'Chapter 1.pdf', path, 'application/pdf', 120000]);
check('the owner adds a file record', !r.error, r.error);
r = await user('student_2', 'insert into resources (folder_id, name, storage_path) values ($1, $2, $3)', [shared, 'Spam.pdf', `${ISI}/${shared}/spam.pdf`]);
check('nobody else adds files to your folder', r.error?.includes('row-level security'), r.error);
r = await user('student_1', 'insert into resources (folder_id, name, storage_path) values ($1, $2, $3)', [shared, 'Wrong.pdf', `${ISI}/${priv}/wrong.pdf`]);
check('a file record must point inside its own folder', r.error?.includes('row-level security'), r.error);
r = await user('student_2', 'select count(*)::int as n from resources');
check('files in public folders are readable', value(r, 'n') === 1, JSON.stringify(r));
r = await user('student_2', 'select remove_resource_folder($1, $2)', [shared, 'Spam']);
check('students cannot remove others\' folders', r.error?.includes('not_found'), r.error);
r = await user('admin_1', 'select remove_resource_folder($1, $2)', [shared, 'Copyrighted textbook']);
check("the university's administration cannot remove folders (the owner moderates)", r.error?.includes('not_found'), r.error);
r = await user('student_enit', "insert into resource_folders (name, subject, visibility) values ('Signals', 'Maths', 'public') returning id");
r = await user('owner_1', "select count(*)::int as n from resource_folders where visibility = 'public'");
check("the owner reads every university's shared folders, to moderate", value(r, 'n') === 2, JSON.stringify(r));
r = await user('owner_1', 'select count(*)::int as n from resource_folders where id = $1', [priv]);
check("the owner never sees a student's private folder", value(r, 'n') === 0, JSON.stringify(r));
r = await user('owner_1', 'select remove_resource_folder($1, $2)', [priv, 'Spam']);
check('nor touches it', r.error?.includes('not_found'), r.error);
r = await user('owner_1', 'select remove_resource_folder($1, $2)', [shared, 'Copyrighted textbook']);
check('the owner removes a public folder with a reason, audited', !r.error, r.error);
r = await user('student_1', 'select count(*)::int as n from resources');
check('…and its files go with it', value(r, 'n') === 0, JSON.stringify(r));

// Study groups
r = await user('student_1', "insert into study_groups (subject, title, meets, capacity, contact) values ('Databases', 'SQL before the exam', 'Wednesdays 16:00, library', 2, 'https://chat.example/sql') returning id");
const group = value(r, 'id');
check('a student starts a study group', !!group, r.error);
r = await user('admin_1', "insert into study_groups (subject, title) values ('Admin', 'Not a student')");
check('only students start groups', r.error?.includes('row-level security'), r.error);
r = await user('student_2', 'select list_study_groups() as g');
let g = value(r, 'g')?.[0];
check('others see the group, its size, but not its contact', g?.members === 1 && g?.joined === false && g?.contact === null, JSON.stringify(g));
r = await user('student_2', 'select join_study_group($1)', [group]);
check('a student joins', !r.error, r.error);
r = await user('student_2', 'select list_study_groups() as g');
g = value(r, 'g')?.[0];
check('members see the contact', g?.joined === true && g?.contact === 'https://chat.example/sql', JSON.stringify(g));
r = await user('student_3', 'select join_study_group($1)', [group]);
check('a full group turns people away', r.error?.includes('group_full'), r.error);
r = await user('student_enit', 'select join_study_group($1)', [group]);
check('groups of other universities cannot be joined', r.error?.includes('not_found'), r.error);
await user('student_1', 'select leave_study_group($1)', [group]);
await user('student_2', 'select leave_study_group($1)', [group]);
r = await db.query('select count(*)::int as n from study_groups');
check('when the last member leaves, the group goes', r.rows[0].n === 0, JSON.stringify(r.rows));

// Focus timer
r = await user('student_1', "insert into pomodoro_prefs (focus_minutes, ambience, background) values (50, 'rain', 'sea')");
check('a student saves focus settings', !r.error, r.error);
r = await user('student_1', "update pomodoro_prefs set ambience = 'keys' returning ambience");
check('…including the calm keys music', value(r, 'ambience') === 'keys', JSON.stringify(r));
r = await user('student_1', 'update pomodoro_prefs set focus_minutes = 95');
check('settings stay in range', r.error?.includes('check constraint'), r.error);
r = await user('student_2', 'select count(*)::int as n from pomodoro_prefs');
check('settings are private', value(r, 'n') === 0, JSON.stringify(r));

done();
