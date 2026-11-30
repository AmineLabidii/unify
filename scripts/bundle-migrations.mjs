// Bundles the migrations into one SQL file for the Supabase SQL editor (docs/SETUP.md, step 4),
// for when you'd rather not use the Supabase CLI. The file ends with the rows the CLI keeps in
// supabase_migrations.schema_migrations, so a later `npx supabase db push` knows they ran.
//
//   npm run db:bundle                          every migration (a new project)
//   npm run db:bundle -- --from 20261205000100 only that one and the ones after it
//
// Writes supabase/.temp/migrations.sql (git-ignored). Paste it into the SQL editor and run it
// once. It runs as one transaction: either everything applies, or nothing does.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const folder = join(root, 'supabase', 'migrations');
const fromIndex = process.argv.indexOf('--from');
const from = fromIndex > -1 ? process.argv[fromIndex + 1] ?? '' : '';
if (fromIndex > -1 && !/^\d{14}$/.test(from)) {
  console.error('--from takes a migration version, like 20261205000100');
  process.exit(1);
}

const files = readdirSync(folder)
  .filter((name) => /^\d{14}_.+\.sql$/.test(name))
  .sort()
  .filter((name) => !from || name.slice(0, 14) >= from);
if (!files.length) {
  console.error(from ? `No migrations from ${from} on.` : 'No migrations found.');
  process.exit(1);
}

const versions = files.map((name) => {
  const [version, ...rest] = name.replace(/\.sql$/, '').split('_');
  return { version, name: rest.join('_') };
});

let sql = `-- Unify: ${files.length} migration(s), in order, as one transaction (npm run db:bundle).\n`;
for (const file of files) {
  sql += `\n-- ═══ ${file} ═══\n${readFileSync(join(folder, file), 'utf8')}\n;\n`;
}
sql += `
-- Recorded the way the Supabase CLI does, so "npx supabase db push" skips these later.
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text not null primary key);
alter table supabase_migrations.schema_migrations add column if not exists statements text[];
alter table supabase_migrations.schema_migrations add column if not exists name text;
alter table supabase_migrations.schema_migrations enable row level security;
insert into supabase_migrations.schema_migrations (version, name) values
${versions.map(({ version, name }) => `  ('${version}', '${name}')`).join(',\n')}
on conflict (version) do nothing;

select string_agg(version, ', ' order by version) as applied from supabase_migrations.schema_migrations;
`;

const out = join(root, 'supabase', '.temp', 'migrations.sql');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, sql);
console.log(`Wrote ${files.length} migration(s) to supabase/.temp/migrations.sql (${Math.round(sql.length / 1024)} KB).`);
console.log('Open Supabase → SQL editor, paste the whole file and run it once.');
