// Every action the database writes to the audit trail has a readable label in all three
// languages, so the audit log never shows a raw name like "report.status_changed". The actions
// come from the functions as they are after every migration (a replaced function's old actions
// are gone). Actions built at run time ('application.' || decision) aren't found here; label them
// by hand. Run: npm run test:db
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createChecks, createDatabase } from './harness.mjs';

const { db } = await createDatabase();
const { check, done } = createChecks();

const locales = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'i18n', 'locales');
const labels = Object.fromEntries(
  ['en', 'fr', 'ar'].map((lang) => [lang, JSON.parse(readFileSync(join(locales, `${lang}.json`), 'utf8')).admin.audit.actions]),
);

const { rows } = await db.query(
  "select p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'app')",
);
const actions = new Set();
for (const { prosrc } of rows) {
  for (const call of prosrc.split('app.audit(').slice(1)) {
    const args = call.slice(0, call.indexOf(';'));
    for (const match of args.matchAll(/'([a-z_]+\.[a-z_]+)'/g)) actions.add(match[1]);
  }
}
check('the database writes the audited actions this test expects', actions.size >= 20, [...actions].join(', '));
for (const action of ['application.approved', 'application.rejected', 'application.needs_info']) actions.add(action);

for (const action of [...actions].sort()) {
  const missing = ['en', 'fr', 'ar'].filter((lang) => !labels[lang][action]);
  check(`the audit log names ${action}`, missing.length === 0, `no label in ${missing.join(', ')}`);
}

done();
