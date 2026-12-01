// Foundation RLS: allowlist signup, own-row access, no self-promotion, admin scope,
// suspension, and the append-only audit trail. Run: npm run test:db
import { createChecks, createDatabase } from './harness.mjs';

const { db, as } = await createDatabase();
const { check: ok, done } = createChecks();

await db.exec(`
  insert into universities (id, slug, name, short_name)
    values ('00000000-0000-0000-0000-000000000001', 'isi', 'Institut Supérieur d''Informatique', 'ISI');
  insert into university_domains (domain, university_id)
    values ('isi.utm.tn', '00000000-0000-0000-0000-000000000001');
  insert into university_domains (domain, university_id, kind)
    values ('staff.isi.tn', '00000000-0000-0000-0000-000000000001', 'staff');
`);

let r = await as('anon', {}, 'select * from list_student_domains()');
ok('anon lists student domains (not staff)', r.rows?.length === 1 && r.rows[0].domain === 'isi.utm.tn', JSON.stringify(r.rows ?? r.error));
r = await as('anon', {}, 'select * from university_domains');
ok('anon cannot read the domains table directly', !!r.error, r.error);
r = await as('anon', {}, 'select ensure_my_profile()');
ok('anon cannot call ensure_my_profile', !!r.error, r.error);
r = await as('authenticated', { sub: 'user_a', role: 'authenticated' }, 'select ensure_my_profile()');
ok('missing email claim is explained', r.error?.includes('email_claim_missing'), r.error);
r = await as('authenticated', { sub: 'user_x', email: 'x@gmail.com' }, 'select ensure_my_profile()');
ok('non-university email is refused', r.error?.includes('email_domain_not_allowed'), r.error);
r = await as('authenticated', { sub: 'user_s', email: 'x@staff.isi.tn' }, 'select ensure_my_profile()');
ok('staff domain cannot self-register as student', r.error?.includes('email_domain_not_allowed'), r.error);
r = await as('authenticated', { sub: 'user_a', email: 'Amira@ISI.utm.tn' }, 'select ensure_my_profile() as p');
ok('student profile created on first sign-in', r.rows?.[0]?.p?.role === 'student' && r.rows[0].p.university.short_name === 'ISI', JSON.stringify(r.rows?.[0]?.p ?? r.error));
r = await as('authenticated', { sub: 'user_b', email: 'b@etudiant.isi.utm.tn' }, 'select ensure_my_profile() as p');
ok('subdomain of an allowed domain works', r.rows?.[0]?.p?.role === 'student', JSON.stringify(r.rows?.[0]?.p ?? r.error));
r = await as('authenticated', { sub: 'user_a', email: 'amira@isi.utm.tn' }, 'select ensure_my_profile() as p');
ok('second call returns the same profile', r.rows?.[0]?.p?.id === 'user_a');
r = await as('authenticated', { sub: 'user_a', email: 'amira@isi.utm.tn' }, 'select id from user_profiles');
ok('a student sees only their own profile', r.rows?.length === 1 && r.rows[0].id === 'user_a', JSON.stringify(r.rows ?? r.error));
r = await as('authenticated', { sub: 'user_a' }, "update user_profiles set role = 'admin' where id = 'user_a'");
ok('a student cannot change their role', !!r.error, r.error);
r = await as('authenticated', { sub: 'user_a' }, "update user_profiles set alias = 'Mimi', use_alias = true where id = 'user_a' returning alias");
ok('a student can set an alias', r.rows?.[0]?.alias === 'Mimi', JSON.stringify(r.rows ?? r.error));
r = await as('authenticated', { sub: 'user_a' }, "update user_profiles set alias = 'Hacker' where id = 'user_b' returning id");
ok("a student cannot edit someone else's profile", (r.rows?.length ?? 0) === 0, JSON.stringify(r.rows ?? r.error));
r = await as('authenticated', { sub: 'user_a' }, 'select action, actor_role from audit_events');
ok('a student sees audit events about themselves only', r.rows?.length === 1 && r.rows[0].action === 'profile.self_registered', JSON.stringify(r.rows ?? r.error));
r = await as('authenticated', { sub: 'user_a' }, "insert into audit_events (action) values ('fake.event')");
ok('nobody can insert audit events through the API', !!r.error, r.error);
// Promote user_b via the superuser (stands in for the milestone-2 approval function).
await db.exec("update user_profiles set role='admin' where id='user_b'");
r = await as('authenticated', { sub: 'user_b' }, 'select id from user_profiles order by id');
ok("a university's administration reads only its own profile (people are the owner's)", r.rows?.length === 1, JSON.stringify(r.rows ?? r.error));
await db.exec("update user_profiles set role='owner' where id='user_b'");
r = await as('authenticated', { sub: 'user_b' }, 'select id from user_profiles order by id');
ok('the owner reads every profile', r.rows?.length === 2, JSON.stringify(r.rows ?? r.error));
await db.exec("update user_profiles set status='suspended' where id='user_b'");
r = await as('authenticated', { sub: 'user_b' }, 'select id from user_profiles order by id');
ok('a suspended owner loses those reads', r.rows?.length === 1, JSON.stringify(r.rows ?? r.error));
r = await as('authenticated', { sub: 'user_b', email: 'b@etudiant.isi.utm.tn' }, 'select ensure_my_profile() as p');
ok('a suspended account still learns its status', r.rows?.[0]?.p?.status === 'suspended');
let e = null; try { await db.exec("update audit_events set action='x.y'"); } catch (err) { e = err.message; }
ok('audit trail is append-only, even for the database owner', e?.includes('append-only'), e);
e = null; try { await db.exec('truncate audit_events'); } catch (err) { e = err.message; }
ok('audit trail cannot be truncated', e?.includes('append-only'), e);

done();
