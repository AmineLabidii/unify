// Creates (or updates) a university and its student email domains, from .env values.
// Uses the secret key, so run it only on a trusted machine: npm run db:seed
//
// Needs: EXPO_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY),
//        UNIVERSITY_NAME, UNIVERSITY_SLUG, UNIVERSITY_EMAIL_DOMAINS (comma-separated).
//        Optional: UNIVERSITY_SHORT_NAME.
import { explain, requireSettings, serviceClient } from './lib/service-client.mjs';

const env = process.env;
requireSettings(['EXPO_PUBLIC_SUPABASE_URL', 'UNIVERSITY_NAME', 'UNIVERSITY_SLUG', 'UNIVERSITY_EMAIL_DOMAINS']);

const domains = env.UNIVERSITY_EMAIL_DOMAINS.split(',')
  .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
  .filter(Boolean);

const db = serviceClient();

const { data: university, error: uniError } = await db
  .from('universities')
  .upsert(
    { slug: env.UNIVERSITY_SLUG, name: env.UNIVERSITY_NAME, short_name: env.UNIVERSITY_SHORT_NAME || null },
    { onConflict: 'slug' },
  )
  .select()
  .single();
if (uniError) {
  console.error('Could not save the university:', explain(uniError));
  process.exit(1);
}

const { error: domainError } = await db
  .from('university_domains')
  .upsert(
    domains.map((domain) => ({ domain, university_id: university.id, kind: 'student' })),
    { onConflict: 'domain' },
  );
if (domainError) {
  console.error('Could not save the domains:', explain(domainError));
  process.exit(1);
}

const { error: auditError } = await db.from('audit_events').insert({
  action: 'university.seeded',
  target_type: 'university',
  target_id: university.id,
  university_id: university.id,
  details: { domains },
});
if (auditError) console.error('Saved, but the audit event failed:', explain(auditError));

console.log(`Saved ${university.name} (${university.slug}) with student domains: ${domains.join(', ')}`);
