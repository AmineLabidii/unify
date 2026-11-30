// The four test accounts (supabase/seed/test-accounts.sql): after the demo data, each address
// signs up with the student form and gets its role at first sign-in, and the seed can run again.
// Run: npm run test:db
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createChecks, createDatabase } from './harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, '..', 'seed', name), 'utf8');
const UNI = '00000000-0000-4000-8000-00000000d0d0';

const { db, as } = await createDatabase();
const { check, done } = createChecks();
const signIn = (sub, email) =>
  as('authenticated', { sub, email, role: 'authenticated' }, 'select public.ensure_my_profile() as p');

let failed = null;
try {
  await db.exec(read('test-accounts.sql'));
} catch (error) {
  failed = error.message;
}
check('without the demo data it says to run demo.sql first', /demo\.sql first/.test(failed ?? ''), failed);

await db.exec(read('demo.sql'));
failed = null;
try {
  await db.exec(read('test-accounts.sql'));
  await db.exec(read('test-accounts.sql'));
} catch (error) {
  failed = error.message;
}
check('it runs after the demo data, and again', failed === null, failed);
const invitations = (await db.query("select role::text from account_invitations where email like 'unify.%+clerk_test@example.org' order by role")).rows;
check('three invitations, once each', invitations.map((i) => i.role).sort().join() === 'admin,club,psychologist', JSON.stringify(invitations));

const domains = (await db.query("select string_agg(domain, ',') as d from public.list_student_domains()")).rows[0]?.d ?? '';
check('all four addresses pass the sign-up form (example.org is a student domain)', domains.split(',').includes('example.org'), domains);

let r = await signIn('user_test_student', 'unify.student+clerk_test@example.org');
check('the student address becomes a student at Demo University',
  r.rows?.[0]?.p?.role === 'student' && r.rows?.[0]?.p?.university?.id === UNI, r.error ?? JSON.stringify(r.rows));
r = await signIn('user_test_club', 'unify.club+clerk_test@example.org');
check('the club address becomes the Test Club account',
  r.rows?.[0]?.p?.role === 'club' && r.rows?.[0]?.p?.club?.name === 'Test Club', r.error ?? JSON.stringify(r.rows));
r = await signIn('user_test_admin', 'unify.admin+clerk_test@example.org');
check('the admin address becomes an admin', r.rows?.[0]?.p?.role === 'admin', r.error ?? JSON.stringify(r.rows));
r = await signIn('user_test_psychologist', 'unify.psychologist+clerk_test@example.org');
check('the psychologist address becomes a psychologist', r.rows?.[0]?.p?.role === 'psychologist', r.error ?? JSON.stringify(r.rows));

r = await as('authenticated', { sub: 'user_test_psychologist', role: 'authenticated' }, 'select public.care_flags() as f');
const flags = r.rows?.[0]?.f ?? [];
check('the psychologist sees the demo students who had a hard week', Array.isArray(flags) && flags.length >= 2, r.error ?? JSON.stringify(flags).slice(0, 200));
r = await as('authenticated', { sub: 'user_test_admin', role: 'authenticated' }, 'select public.care_flags() as f');
check('the admin does not', !!r.error, JSON.stringify(r.rows));

await db.exec(read('test-accounts.sql'));
check('running it again after sign-up changes nothing',
  (await db.query("select count(*)::int as n from account_invitations where email like 'unify.%+clerk_test@example.org'")).rows[0].n === 3);

done();
