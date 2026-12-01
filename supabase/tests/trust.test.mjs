// Trust layer: applications, review, invitations, and claiming a role at first sign-in.
// Run: npm run test:db
import { createChecks, createDatabase } from './harness.mjs';

const { db, as } = await createDatabase();
const { check, done } = createChecks();

const ISI = '00000000-0000-0000-0000-000000000001';
const ENIT = '00000000-0000-0000-0000-000000000002';
await db.exec(`
  insert into universities (id, slug, name) values
    ('${ISI}', 'isi', 'Institut Supérieur d''Informatique'),
    ('${ENIT}', 'enit', 'École Nationale d''Ingénieurs de Tunis');
  insert into university_domains (domain, university_id, kind) values
    ('isi.utm.tn', '${ISI}', 'student'), ('admin.isi.tn', '${ISI}', 'staff'),
    ('enit.utm.tn', '${ENIT}', 'student'), ('admin.enit.tn', '${ENIT}', 'staff');
  insert into user_profiles (id, university_id, role, email) values
    ('admin_isi', '${ISI}', 'admin', 'boss@admin.isi.tn'),
    ('admin_enit', '${ENIT}', 'admin', 'boss@admin.enit.tn'),
    ('owner_1', '${ISI}', 'owner', 'owner@unify.tn'),
    ('student_1', '${ISI}', 'student', 's1@isi.utm.tn');
`);

const anon = (sql, params) => as('anon', {}, sql, params);
const user = (sub, sql, params, email) => as('authenticated', { sub, email }, sql, params);
const submit = (who, kind, uni, org, email, description = 'We run monthly hackathons and coding nights for students.') =>
  who(`select submit_application($1, $2, $3, 'Amira Ben Ali', $4, 'President', $5, 'Sponsored by Dr. Trabelsi', 'https://example.tn/club') as r`,
    [kind, uni, org, email, description]);

let r = await submit(anon, 'club', ISI, 'Google Developer Group', 'gdg.isi@gmail.com');
check('anyone can apply for a club account', r.rows?.[0]?.r?.status === 'pending', r.error);
const clubApp = r.rows?.[0]?.r?.id;

r = await submit(anon, 'admin', ISI, 'Student affairs', 'amira@isi.utm.tn');
check('administration applicants need a staff address', r.error?.includes('staff_email_required'), r.error);
r = await submit(anon, 'admin', ISI, 'Student affairs', 'amira@admin.enit.tn');
check("another university's staff address doesn't count", r.error?.includes('staff_email_required'), r.error);
r = await submit(anon, 'admin', ISI, 'Student affairs', 'Affairs@Admin.ISI.tn');
check('a staff address can apply for administration', r.rows?.[0]?.r?.status === 'pending', r.error);
const adminApp = r.rows?.[0]?.r?.id;

r = await submit(anon, 'club', ISI, 'google developer group', 'other@gmail.com');
check('one open application per club', r.error?.includes('duplicate_application'), r.error);
r = await submit(anon, 'club', ISI, 'Chess Club', 'chess@gmail.com', 'too short');
check('too-short descriptions are refused', r.error?.includes('invalid_input'), r.error);

r = await anon('select count(*)::int as n from account_applications');
check('signed-out visitors cannot read applications', !!r.error || r.rows?.[0]?.n === 0, r.error);
r = await user('student_1', 'select count(*)::int as n from account_applications');
check('students cannot read applications', r.rows?.[0]?.n === 0, r.error);
r = await user('admin_isi', 'select count(*)::int as n from account_applications');
check("a university's administration cannot read applications (the owner decides)", r.rows?.[0]?.n === 0, JSON.stringify(r));
r = await user('owner_1', 'select count(*)::int as n from account_applications');
check('the owner reads every application', r.rows?.[0]?.n === 2, JSON.stringify(r));

r = await user('student_1', "select review_application($1, 'approved') as r", [clubApp]);
check('students cannot review', r.error?.includes('not_allowed'), r.error);
r = await user('admin_isi', "select review_application($1, 'approved') as r", [clubApp]);
check("the university's administration cannot review", r.error?.includes('not_allowed'), r.error);
r = await user('admin_enit', "select review_application($1, 'approved') as r", [clubApp]);
check("nor can another university's administration", r.error?.includes('not_allowed'), r.error);
r = await user('owner_1', "select review_application($1, 'rejected') as r", [clubApp]);
check('declining needs a note', r.error?.includes('note_required'), r.error);
r = await user('owner_1', "select review_application($1, 'needs_info', 'Who is your faculty sponsor?') as r", [clubApp]);
check('the owner can ask for more information', r.rows?.[0]?.r?.status === 'needs_info', r.error);
r = await anon('select get_application_status($1, $2) as s', [clubApp, 'GDG.isi@gmail.com']);
check('the applicant reads the status and note with their email', r.rows?.[0]?.s?.note === 'Who is your faculty sponsor?', JSON.stringify(r));
r = await anon('select get_application_status($1, $2) as s', [clubApp, 'someone@else.tn']);
check('a wrong email reveals nothing', r.rows?.[0]?.s === null, JSON.stringify(r));

r = await user('owner_1', "select review_application($1, 'approved') as r", [clubApp]);
check('approving a club creates the club and an invitation', !!r.rows?.[0]?.r?.club_id && !!r.rows?.[0]?.r?.invitation_id, r.error);
r = await user('owner_1', "select review_application($1, 'approved') as r", [clubApp]);
check('a decided application stays decided', r.error?.includes('already_decided'), r.error);
r = await submit(anon, 'club', ISI, 'Google Developer Group', 'new@gmail.com');
check('an existing club cannot apply again', r.error?.includes('club_exists'), r.error);

r = await user('club_user', 'select ensure_my_profile() as p', [], 'gdg.isi@gmail.com');
const club = r.rows?.[0]?.p;
check('the invited email signs in as the club', club?.role === 'club' && club?.club?.name === 'Google Developer Group', JSON.stringify(r));
r = await user('owner_1', "select status from account_invitations where email = 'gdg.isi@gmail.com'");
check('the invitation is marked accepted', r.rows?.[0]?.status === 'accepted', JSON.stringify(r));
r = await user('student_1', 'select name from clubs');
check('students see the clubs of their university', r.rows?.length === 1, JSON.stringify(r));
r = await user('admin_enit', 'select name from clubs');
check("other universities don't see them", r.rows?.length === 0, JSON.stringify(r));

r = await user('owner_1', "select review_application($1, 'approved') as r", [adminApp]);
check('the owner can approve an administration account', !!r.rows?.[0]?.r?.invitation_id, r.error);
r = await user('affairs_user', 'select ensure_my_profile() as p', [], 'affairs@admin.isi.tn');
check('the approved staff member signs in as an admin', r.rows?.[0]?.p?.role === 'admin', JSON.stringify(r));

r = await user('student_1', "select invite_psychologist('dr.salma@gmail.com', 'Dr. Salma', $1) as r", [ISI]);
check('students cannot invite psychologists', r.error?.includes('not_allowed'), r.error);
r = await user('admin_isi', "select invite_psychologist('dr.salma@gmail.com', 'Dr. Salma', $1) as r", [ISI]);
check("a university's administration cannot either", r.error?.includes('not_allowed'), r.error);
r = await user('owner_1', "select invite_psychologist('nobody@gmail.com', 'Nobody', $1) as r", ['00000000-0000-0000-0000-00000000dead']);
check('an unknown university is refused', r.error?.includes('invalid_input'), r.error);
r = await user('owner_1', "select invite_psychologist('Dr.Salma@gmail.com', 'Dr. Salma', $1) as r", [ENIT]);
check('the owner invites a psychologist for the university they pick', !!r.rows?.[0]?.r?.invitation_id, r.error);
const psychInvite = r.rows?.[0]?.r?.invitation_id;
r = await db.query('select university_id from account_invitations where id = $1', [psychInvite]);
check('the invitation belongs to that university', r.rows?.[0]?.university_id === ENIT, JSON.stringify(r.rows));
r = await user('owner_1', "select invite_psychologist('dr.salma@gmail.com', 'Dr. Salma', $1) as r", [ISI]);
check('one open invitation per email', r.error?.includes('invitation_exists'), r.error);
r = await user('student_1', 'select mark_invitation_sent($1, $2)', [psychInvite, 'inv_123']);
check('only the owner marks invitations as sent', r.error?.includes('not_allowed'), r.error);
r = await user('admin_enit', 'select mark_invitation_sent($1, $2)', [psychInvite, 'inv_123']);
check("…not even the administration of the invitation's university", r.error?.includes('not_allowed'), r.error);
r = await user('student_1', 'select invitation_for_sending($1) as i', [psychInvite]);
check('students cannot read invitation details', r.error?.includes('not_allowed'), r.error);
r = await user('admin_enit', 'select invitation_for_sending($1) as i', [psychInvite]);
check('nor can the administration', r.error?.includes('not_allowed'), r.error);
r = await user('owner_1', 'select invitation_for_sending($1) as i', [psychInvite]);
check('the email function gets the details as the owner', r.rows?.[0]?.i?.email === 'dr.salma@gmail.com' && r.rows?.[0]?.i?.role === 'psychologist', JSON.stringify(r));
r = await user('owner_1', 'select mark_invitation_sent($1, $2)', [psychInvite, 'inv_123']);
check('the owner marks an invitation as sent', !r.error, r.error);
r = await user('psych_user', 'select ensure_my_profile() as p', [], 'dr.salma@gmail.com');
check('the psychologist signs in with the invited email, at that university',
  r.rows?.[0]?.p?.role === 'psychologist' && r.rows?.[0]?.p?.real_name === 'Dr. Salma' && r.rows?.[0]?.p?.university?.id === ENIT, JSON.stringify(r));

r = await user('owner_1', "select invite_psychologist('dr.karim@gmail.com', 'Dr. Karim', $1) as r", [ISI]);
const karim = r.rows?.[0]?.r?.invitation_id;
r = await user('admin_isi', 'select revoke_invitation($1)', [karim]);
check("a university's administration cannot withdraw an invitation", r.error?.includes('not_allowed'), r.error);
r = await user('owner_1', 'select revoke_invitation($1)', [karim]);
check('the owner can withdraw an invitation', !r.error, r.error);
r = await user('karim_user', 'select ensure_my_profile() as p', [], 'dr.karim@gmail.com');
check('a withdrawn invitation gives no account', r.error?.includes('email_domain_not_allowed'), r.error);

r = await user('student_1', 'select count(*)::int as n from account_invitations');
check('students cannot read invitations', r.rows?.[0]?.n === 0, r.error);
r = await user('admin_isi', 'select count(*)::int as n from account_invitations');
check('nor can the administration', r.rows?.[0]?.n === 0, r.error);
r = await user('owner_1', "select action from audit_events where action like 'application.%' or action like 'invitation.%' or action like 'club.%' order by id");
const actions = (r.rows ?? []).map((x) => x.action);
check('every step is in the audit trail',
  ['application.submitted', 'application.needs_info', 'club.created', 'invitation.created', 'application.approved', 'invitation.accepted', 'invitation.sent', 'invitation.revoked'].every((a) => actions.includes(a)),
  actions.join(', '));
r = await user('admin_isi', 'select count(*)::int as n from audit_events');
check("the administration doesn't read the trail", r.rows?.[0]?.n === 0, JSON.stringify(r));

done();
