// Campus: the lost-and-found board and maintenance reports.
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
    ('admin_1', '${ISI}', 'admin', 'a@admin.isi.tn'), ('admin_enit', '${ENIT}', 'admin', 'a@admin.enit.tn'),
    ('student_1', '${ISI}', 'student', 's1@isi.utm.tn'), ('student_2', '${ISI}', 'student', 's2@isi.utm.tn'),
    ('student_enit', '${ENIT}', 'student', 'e@enit.utm.tn');
`);
const user = (sub, sql, params) => as('authenticated', { sub }, sql, params);
const value = (r, key) => r.rows?.[0]?.[key];

let r = await user('student_1', "insert into lost_items (kind, title, place, contact) values ('found', 'Blue water bottle', 'Amphi A', 'Left at the library desk') returning id");
const bottle = value(r, 'id');
check('a student posts a found item (university and poster filled in)', !!bottle, r.error);
r = await user('student_1', "insert into lost_items (university_id, kind, title) values ($1, 'lost', 'Keys')", [ENIT]);
check('nobody posts to another university\'s board', r.error?.includes('row-level security'), r.error);
r = await user('student_1', "insert into lost_items (reporter_id, kind, title) values ('student_2', 'lost', 'Keys')");
check('nobody posts as someone else', r.error?.includes('row-level security'), r.error);
r = await user('student_2', 'select count(*)::int as n from lost_items');
check('the board is shared within the university', value(r, 'n') === 1, JSON.stringify(r));
r = await user('student_enit', 'select count(*)::int as n from lost_items');
check('…and only there', value(r, 'n') === 0, JSON.stringify(r));
r = await user('student_2', "update lost_items set title = 'Mine now' where id = $1", [bottle]);
r = await user('student_1', 'select title from lost_items where id = $1', [bottle]);
check('only the poster edits an item', value(r, 'title') === 'Blue water bottle', JSON.stringify(r));
r = await user('student_1', "update lost_items set status = 'resolved', resolved_at = now() where id = $1", [bottle]);
check('the poster marks it resolved', !r.error, r.error);
r = await user('student_2', 'select count(*)::int as n from lost_items');
check('resolved items leave the board', value(r, 'n') === 0, JSON.stringify(r));
r = await user('student_1', 'select count(*)::int as n from lost_items');
check('…but the poster still sees theirs', value(r, 'n') === 1, JSON.stringify(r));
r = await user('student_2', "insert into lost_items (kind, title) values ('lost', 'Something rude') returning id");
const rude = value(r, 'id');
r = await user('student_enit', "insert into lost_items (kind, title) values ('found', 'Grey scarf') returning id");
r = await user('owner_1', 'select count(*)::int as n from lost_items');
check("the owner reads every university's board, resolved posts included, to moderate", value(r, 'n') === 3, JSON.stringify(r));
r = await user('admin_1', 'select remove_lost_item($1, $2)', [rude, 'Not an item']);
check("the university's administration cannot remove posts (the owner moderates)", r.error?.includes('not_found'), r.error);
r = await user('admin_1', 'select count(*)::int as n from lost_items where id = $1', [rude]);
check('the administration sees the open board like everyone', value(r, 'n') === 1, JSON.stringify(r));
r = await user('owner_1', 'select remove_lost_item($1, $2)', [rude, '']);
check('removing a post needs a reason', r.error?.includes('note_required'), r.error);
r = await user('owner_1', 'select remove_lost_item($1, $2)', [rude, 'Not a lost item']);
check('the owner removes a post, audited', !r.error, r.error);

r = await user('student_1', "insert into maintenance_reports (category, place, description) values ('plumbing', 'Block B, 1st floor toilets', 'The tap won''t stop running.') returning id");
const tap = value(r, 'id');
check('a student reports a problem', !!tap, r.error);
r = await user('student_1', "insert into maintenance_reports (category, place, description, status) values ('it', 'Lab 2', 'Projector', 'resolved')");
check('reports always start open', r.error?.includes('row-level security'), r.error);
r = await user('student_2', 'select count(*)::int as n from maintenance_reports');
check('students only see their own reports', value(r, 'n') === 0, JSON.stringify(r));
r = await user('admin_1', 'select count(*)::int as n from maintenance_reports');
check('admins see their university\'s reports', value(r, 'n') === 1, JSON.stringify(r));
r = await user('admin_enit', 'select count(*)::int as n from maintenance_reports');
check('…and only theirs', value(r, 'n') === 0, JSON.stringify(r));
r = await user('student_1', "update maintenance_reports set status = 'resolved' where id = $1", [tap]);
check('reporters cannot change the status themselves', r.error?.includes('permission denied'), r.error);
r = await user('student_2', 'select update_report_status($1, $2, $3)', [tap, 'resolved', 'Done']);
check('students cannot move reports along', r.error?.includes('not_found'), r.error);
r = await user('admin_1', 'select update_report_status($1, $2, $3)', [tap, 'in_progress', 'A plumber comes on Tuesday.']);
check('an admin moves a report along with a note', !r.error, r.error);
r = await user('student_1', 'select status, staff_note from maintenance_reports where id = $1', [tap]);
check('the reporter sees the status and the note', value(r, 'status') === 'in_progress' && value(r, 'staff_note') === 'A plumber comes on Tuesday.', JSON.stringify(r));
r = await user('student_1', 'delete from maintenance_reports where id = $1 returning id', [tap]);
check('a report in progress cannot be withdrawn', (r.rows ?? []).length === 0, JSON.stringify(r));
r = await user('owner_1', 'select update_report_status($1, $2, $3)', [tap, 'resolved', 'Fixed']);
check("the owner doesn't move reports along (that's the administration's job)", r.error?.includes('not_found'), r.error);
r = await user('owner_1', "select action from audit_events where action in ('report.status_changed', 'lost_item.removed') order by id");
check('status changes and removals are audited', (r.rows ?? []).length === 2, JSON.stringify(r));
r = await user('admin_1', 'select count(*)::int as n from audit_events');
check("the administration doesn't read the audit trail", value(r, 'n') === 0, JSON.stringify(r));

done();
