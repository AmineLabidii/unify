// Server-side two-step for admins and the owner (app_settings.require_admin_second_factor).
// Run: npm run test:db
import { createChecks, createDatabase } from './harness.mjs';

const { db, as } = await createDatabase();
const { check, done } = createChecks();
const UNI = '00000000-0000-0000-0000-000000000001';
await db.exec(`
  insert into universities (id, slug, name) values ('${UNI}', 'isi', 'ISI');
  insert into user_profiles (id, university_id, role, email) values
    ('admin_1', '${UNI}', 'admin', 'a@admin.isi.tn'),
    ('owner_1', '${UNI}', 'owner', 'o@unify.tn'),
    ('student_1', '${UNI}', 'student', 's@isi.utm.tn');
`);
const value = (r, key) => r.rows?.[0]?.[key];
const manages = async (claims) => value(await as('authenticated', claims, 'select app.can_manage($1) as ok', [UNI]), 'ok');
const roleOf = async (claims) => value(await as('authenticated', claims, 'select app.my_role()::text as role'), 'role');
const noCode = [3, -1];
const withCode = [3, 2];

check('switch off: an administration account keeps its role without a second factor', (await roleOf({ sub: 'admin_1' })) === 'admin');
check('switch off: so does the owner, who manages', (await roleOf({ sub: 'owner_1', fva: noCode })) === 'owner' &&
  (await manages({ sub: 'owner_1', fva: noCode })) === true);

await db.exec("update app_settings set value = 'true' where key = 'require_admin_second_factor'");
check('switch on: no fva claim, no role', (await roleOf({ sub: 'admin_1' })) === null);
check('switch on: a session without the second factor gets none', (await roleOf({ sub: 'admin_1', fva: noCode })) === null);
check('switch on: a session with the code gets its role back', (await roleOf({ sub: 'admin_1', fva: withCode })) === 'admin');
check('switch on: the owner needs the code too', (await manages({ sub: 'owner_1', fva: noCode })) === false &&
  (await manages({ sub: 'owner_1', fva: withCode })) === true);
check('…and only the owner manages, even with the code', (await manages({ sub: 'admin_1', fva: withCode })) === false);
let r = await as('authenticated', { sub: 'admin_1', fva: noCode }, 'select count(*)::int as n from audit_events');
check('…and reads no audit log', value(r, 'n') === 0 || !!r.error, JSON.stringify(r));
r = await as('authenticated', { sub: 'student_1' }, 'select app.my_role() as role');
check('students are not affected', value(r, 'role') === 'student', JSON.stringify(r));
r = await as('authenticated', { sub: 'admin_1', fva: noCode }, 'select ensure_my_profile() as p');
check('the profile still says admin, so the app can ask for the code', value(r, 'p')?.role === 'admin', JSON.stringify(r));

r = await as('authenticated', { sub: 'admin_1', fva: withCode }, "update app_settings set value = 'false' returning key");
check('nobody can flip the switch through the API', !!r.error || (r.rows ?? []).length === 0, JSON.stringify(r));
r = await as('authenticated', { sub: 'owner_1', fva: withCode }, 'select * from app_settings');
check('…or read it', !!r.error || (r.rows ?? []).length === 0, JSON.stringify(r));

done();
