// Runs every migration in supabase/migrations against an in-process Postgres (PGlite) with a
// small stand-in for Supabase (API roles and auth.jwt()), so RLS can be tested without Docker.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PGlite } from '@electric-sql/pglite';

const migrations = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

export async function createDatabase() {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create schema extensions;
    create function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.jwt() to anon, authenticated;
    grant usage on schema public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  `);
  for (const file of readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(migrations, file), 'utf8'));
  }

  /** Run SQL as an API role with the given JWT claims, like a Supabase request would. */
  async function as(role, claims, sql, params) {
    const json = JSON.stringify(claims).replace(/'/g, "''");
    await db.exec(`reset role; select set_config('request.jwt.claims', '${json}', false); set role ${role};`);
    try {
      return { rows: (await db.query(sql, params)).rows };
    } catch (error) {
      return { error: error.message };
    } finally {
      await db.exec('reset role');
    }
  }

  return { db, as };
}

/** Tiny test runner: check(name, condition, detail). Exits non-zero on any failure. */
export function createChecks() {
  let passed = 0;
  let failed = 0;
  return {
    check(name, condition, detail = '') {
      if (condition) passed += 1;
      else failed += 1;
      console.log(`${condition ? 'ok  ' : 'FAIL'} ${name}${!condition && detail ? ` (${detail})` : ''}`);
    },
    done() {
      console.log(`\n${passed} passed, ${failed} failed`);
      process.exit(failed ? 1 : 0);
    },
  };
}
