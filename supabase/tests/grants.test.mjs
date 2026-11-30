// Supabase's new defaults (since 30 May 2026) grant nothing in the public schema automatically.
// The migrations must give the API roles exactly the access they had under the old defaults: no
// less (or the app breaks), no more (or something private opens). This builds the database both
// ways and compares what anon, authenticated and service_role can do with every table, column and
// function. It also runs the seed scripts' statements with the secret key on a new project.
// Run: npm run test:db
import { createChecks, createDatabase } from './harness.mjs';

const { check, done } = createChecks();
const ROLES = ['anon', 'authenticated', 'service_role'];

/** What each API role may do: table and column privileges, functions, schemas. */
async function access(db) {
  const rows = async (sql) => (await db.query(sql)).rows;
  const result = new Map();
  const tables = await rows(`
    select c.oid, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p', 'f') order by c.relname`);
  for (const table of tables) {
    const columns = await rows(
      `select attname from pg_attribute where attrelid = ${table.oid} and attnum > 0 and not attisdropped order by attnum`,
    );
    for (const role of ROLES) {
      for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
        const [{ whole }] = await rows(`select has_table_privilege('${role}', ${table.oid}, '${privilege}') as whole`);
        if (whole) {
          result.set(`${role} ${privilege} ${table.relname}`, true);
          continue;
        }
        for (const { attname } of columns) {
          if (privilege === 'DELETE') break;
          const [{ some }] = await rows(
            `select has_column_privilege('${role}', ${table.oid}, '${attname}', '${privilege}') as some`,
          );
          if (some) result.set(`${role} ${privilege} ${table.relname}.${attname}`, true);
        }
      }
    }
  }
  await db.exec("set search_path = ''");
  const functions = await rows(`
    select p.oid, p.oid::regprocedure::text as signature
    from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'app') and p.prorettype <> 'pg_catalog.trigger'::pg_catalog.regtype
    order by 2`);
  await db.exec('reset search_path');
  for (const fn of functions) {
    for (const role of ROLES) {
      const [{ ok }] = await rows(`select has_function_privilege('${role}', ${fn.oid}, 'EXECUTE') as ok`);
      if (ok) result.set(`${role} EXECUTE ${fn.signature}`, true);
    }
  }
  for (const schema of ['public', 'app']) {
    for (const role of ROLES) {
      const [{ ok }] = await rows(`select has_schema_privilege('${role}', '${schema}', 'USAGE') as ok`);
      if (ok) result.set(`${role} USAGE schema ${schema}`, true);
    }
  }
  return result;
}

const old = await createDatabase({ defaults: 'old' });
const current = await createDatabase();
const before = await access(old.db);
const after = await access(current.db);

// service_role had USAGE on public only through Supabase's own setup; it's the same on both.
const missing = [...before.keys()].filter((key) => !after.has(key));
const extra = [...after.keys()].filter((key) => !before.has(key));
check('a new project gives the API roles everything an old project gave', missing.length === 0, missing.slice(0, 12).join('; '));
check('and nothing more', extra.length === 0, extra.slice(0, 12).join('; '));
check('the comparison covers tables, columns and functions', before.size > 150, String(before.size));

// ── What the grants must never open ──────────────────────────────────────────
const { as, db } = current;
const health = ['health_checkins', 'health_consent', 'burnout_thresholds', 'care_settings', 'psych_flags', 'care_outreach', 'care_slots', 'care_events'];
const signedOutHealth = [...after.keys()].filter((key) => key.startsWith('anon ') && health.some((t) => key.includes(` ${t}`)));
check('signed-out visitors can touch no health table', signedOutHealth.length === 0, signedOutHealth.join('; '));
const writable = [...after.keys()].filter(
  (key) => key.startsWith('authenticated ') && /^(authenticated) (INSERT|UPDATE|DELETE) /.test(key) && health.some((t) => key.includes(` ${t}`)),
);
check('signed-in people never write health tables directly (only through their functions)', writable.length === 0, writable.join('; '));
const truncate = (
  await db.query(`
    select c.relname, r.role from pg_class c join pg_namespace n on n.oid = c.relnamespace,
      (values ('anon'), ('authenticated')) r(role)
    where n.nspname = 'public' and c.relkind = 'r' and has_table_privilege(r.role, c.oid, 'TRUNCATE')`)
).rows;
check('nobody outside the server can TRUNCATE, which skips RLS', truncate.length === 0, JSON.stringify(truncate));
const withoutRls = (
  await db.query(`
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`)
).rows;
check('every table has Row Level Security on', withoutRls.length === 0, JSON.stringify(withoutRls));

// ── The seed scripts with the secret key, on a new project ───────────────────
const service = (sql, params) => as('service_role', {}, sql, params);
let r = await service(
  `insert into public.universities (slug, name, short_name) values ('insat', 'INSAT', 'INSAT')
   on conflict (slug) do update set name = excluded.name, short_name = excluded.short_name returning id`,
);
check('db:seed saves a university', !r.error, r.error);
const university = r.rows?.[0]?.id;
r = await service(
  `insert into public.university_domains (domain, university_id, kind) values ('insat.ucar.tn', $1, 'student')
   on conflict (domain) do update set university_id = excluded.university_id, kind = excluded.kind returning domain`,
  [university],
);
check('db:seed saves its student domains', !r.error, r.error);
r = await service(
  `insert into public.audit_events (action, target_type, target_id, university_id, details)
   values ('university.seeded', 'university', $1::text, $2::uuid, '{"domains": ["insat.ucar.tn"]}')`,
  [university, university],
);
check('db:seed writes its audit event', !r.error, r.error);
r = await service(`select count(*)::int as n from public.care_settings where university_id = $1`, [university]);
check('the new university gets its care rows', r.rows?.[0]?.n === 1, r.error ?? JSON.stringify(r.rows));
r = await service(`select id, name from public.universities where slug = 'insat'`);
check('owner:invite finds the university', r.rows?.length === 1, r.error);
r = await service(
  `insert into public.account_invitations (email, role, university_id, status)
   values ('owner@insat.ucar.tn', 'owner', $1, 'approved') returning id`,
  [university],
);
check('owner:invite creates the invitation', !r.error && r.rows?.length === 1, r.error);
r = await as('authenticated', { sub: 'user_owner', email: 'owner@insat.ucar.tn', role: 'authenticated' }, 'select public.ensure_my_profile() as p');
check('the owner signs up and gets the owner role', r.rows?.[0]?.p?.role === 'owner', r.error ?? JSON.stringify(r.rows));

done();
