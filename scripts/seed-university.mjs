// Creates (or updates) a university and its student email domains, from .env values.
// Uses the service-role key, so run it only on a trusted machine: npm run db:seed
//
// Needs: EXPO_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, UNIVERSITY_NAME,
//        UNIVERSITY_SLUG, UNIVERSITY_EMAIL_DOMAINS (comma-separated). Optional: UNIVERSITY_SHORT_NAME.
import { createClient } from '@supabase/supabase-js';

const env = process.env;
const missing = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'UNIVERSITY_NAME',
  'UNIVERSITY_SLUG',
  'UNIVERSITY_EMAIL_DOMAINS',
].filter((name) => !env[name]);
if (missing.length) {
  console.error(`Missing in .env: ${missing.join(', ')}`);
  process.exit(1);
}

const domains = env.UNIVERSITY_EMAIL_DOMAINS.split(',')
  .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
  .filter(Boolean);

const db = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const { data: university, error: uniError } = await db
  .from('universities')
  .upsert(
    { slug: env.UNIVERSITY_SLUG, name: env.UNIVERSITY_NAME, short_name: env.UNIVERSITY_SHORT_NAME || null },
    { onConflict: 'slug' },
  )
  .select()
  .single();
if (uniError) {
  console.error('Could not save the university:', uniError.message);
  process.exit(1);
}

const { error: domainError } = await db
  .from('university_domains')
  .upsert(
    domains.map((domain) => ({ domain, university_id: university.id, kind: 'student' })),
    { onConflict: 'domain' },
  );
if (domainError) {
  console.error('Could not save the domains:', domainError.message);
  process.exit(1);
}

await db.from('audit_events').insert({
  action: 'university.seeded',
  target_type: 'university',
  target_id: university.id,
  university_id: university.id,
  details: { domains },
});

console.log(`Saved ${university.name} (${university.slug}) with student domains: ${domains.join(', ')}`);
