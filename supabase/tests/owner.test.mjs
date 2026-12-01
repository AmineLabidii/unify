// Owner tools (universities, domains) and account status (pause, resume, close).
// Run: npm run test:db
import { createChecks, createDatabase } from './harness.mjs';

const { db, as } = await createDatabase();
const { check, done } = createChecks();

const ISI = '00000000-0000-0000-0000-000000000001';
await db.exec(`
  insert into universities (id, slug, name) values ('${ISI}', 'isi', 'ISI');
  insert into university_domains (domain, university_id) values ('isi.utm.tn', '${ISI}');
  insert into user_profiles (id, university_id, role, email) values
    ('owner_1', '${ISI}', 'owner', 'owner@unify.tn'),
    ('admin_1', '${ISI}', 'admin', 'a1@admin.isi.tn'),
    ('admin_2', '${ISI}', 'admin', 'a2@admin.isi.tn'),
    ('student_1', '${ISI}', 'student', 's1@isi.utm.tn'),
    ('club_1', '${ISI}', 'club', 'club@gmail.com');
`);
const user = (sub, sql, params) => as('authenticated', { sub }, sql, params);

let r = await user('admin_1', "select create_university('enit', 'ENIT') as id");
check('admins cannot add universities', r.error?.includes('not_allowed'), r.error);
r = await user('owner_1', "select create_university('ENIT', 'École Nationale d''Ingénieurs de Tunis', 'ENIT') as id");
const enit = r.rows?.[0]?.id;
check('the owner adds a university', !!enit, r.error);
r = await user('owner_1', "select create_university('enit', 'Again') as id");
check('university slugs are unique', r.error?.includes('slug_taken'), r.error);
r = await user('owner_1', "select add_university_domain($1, '@ENIT.utm.tn', 'student')", [enit]);
check('the owner adds a student domain (with or without @)', !r.error, r.error);
r = await user('owner_1', "select add_university_domain($1, 'enit.utm.tn', 'staff')", [enit]);
check('a domain belongs to one university', r.error?.includes('domain_taken'), r.error);
r = await user('owner_1', "select add_university_domain($1, 'not a domain', 'staff')", [enit]);
check('malformed domains are refused', r.error?.includes('invalid_input'), r.error);
r = await user('owner_1', 'select list_universities_with_domains() as l');
const list = r.rows?.[0]?.l ?? [];
check('the owner sees universities with domains and counts', list.length === 2 && list.some((u) => u.slug === 'enit' && u.domains[0]?.domain === 'enit.utm.tn'), JSON.stringify(list));
r = await user('admin_1', 'select list_universities_with_domains() as l');
check('admins cannot list every university', r.error?.includes('not_allowed'), r.error);
r = await as('anon', {}, 'select domain from list_student_domains()');
check('a new student domain works for sign-up right away', (r.rows ?? []).some((d) => d.domain === 'enit.utm.tn'), JSON.stringify(r));
r = await user('owner_1', "select remove_university_domain('enit.utm.tn')");
check('the owner removes a domain', !r.error, r.error);

r = await user('owner_1', "select set_account_status('student_1', 'suspended', '')");
check('pausing an account needs a reason', r.error?.includes('note_required'), r.error);
r = await user('student_1', "select set_account_status('club_1', 'suspended', 'spam')");
check('students cannot pause accounts', r.error?.includes('not_allowed'), r.error);
r = await user('admin_1', "select set_account_status('club_1', 'suspended', 'Posted spam twice')");
check("a university's administration cannot pause accounts (people are the owner's)", r.error?.includes('not_allowed'), r.error);
r = await user('admin_1', "select set_account_status('admin_2', 'suspended', 'test')");
check('nor other administration accounts', r.error?.includes('not_allowed'), r.error);
r = await user('owner_1', "select set_account_status('owner_1', 'suspended', 'test')");
check('nobody pauses themselves', r.error?.includes('not_yourself'), r.error);
r = await user('admin_1', "select set_account_status('owner_1', 'suspended', 'test')");
check('the owner cannot be paused', r.error?.includes('not_allowed'), r.error);
r = await user('owner_1', "select set_account_status('club_1', 'suspended', 'Posted spam twice')");
check('the owner pauses a club account', !r.error, r.error);
r = await user('club_1', 'select count(*)::int as n from clubs');
check('a paused account loses access at once', r.rows?.[0]?.n === 0, JSON.stringify(r));
r = await user('owner_1', "select set_account_status('club_1', 'active', 'Talked it through')");
check('the owner resumes the account', !r.error, r.error);
r = await user('owner_1', "select set_account_status('admin_2', 'revoked', 'Left the university')");
check('the owner closes an administration account', !r.error, r.error);
r = await user('owner_1', "select set_account_status('admin_2', 'active', 'Oops')");
check('closing an account is final', r.error?.includes('account_closed'), r.error);
r = await user('owner_1', "select action, details->>'reason' as reason from audit_events where action like 'account.%' order by id");
const trail = (r.rows ?? []).map((x) => `${x.action}:${x.reason}`);
check('every status change is audited with its reason',
  trail.includes('account.suspended:Posted spam twice') && trail.includes('account.reactivated:Talked it through') && trail.includes('account.closed:Left the university'),
  trail.join(', '));

done();
