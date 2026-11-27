// Creates the owner's invitation: the root account that approves each university's first
// administration account. Run once, on a trusted machine (uses the service-role key):
//   OWNER_EMAIL=you@example.com UNIVERSITY_SLUG=isi npm run owner:invite
// Then sign up in the app with that email; the account becomes the owner.
import { createClient } from '@supabase/supabase-js';

const env = process.env;
const missing = ['EXPO_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'OWNER_EMAIL', 'UNIVERSITY_SLUG'].filter(
  (name) => !env[name],
);
if (missing.length) {
  console.error(`Missing: ${missing.join(', ')} (put them in .env or pass them on the command line)`);
  process.exit(1);
}

const db = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const email = env.OWNER_EMAIL.trim().toLowerCase();

const { data: university, error: uniError } = await db
  .from('universities')
  .select('id, name')
  .eq('slug', env.UNIVERSITY_SLUG)
  .single();
if (uniError || !university) {
  console.error(`No university with slug "${env.UNIVERSITY_SLUG}". Run npm run db:seed first.`);
  process.exit(1);
}

const { data: invitation, error } = await db
  .from('account_invitations')
  .insert({ email, role: 'owner', university_id: university.id, status: 'approved' })
  .select('id')
  .single();
if (error) {
  console.error('Could not create the invitation:', error.message);
  process.exit(1);
}

await db.from('audit_events').insert({
  action: 'invitation.created',
  target_type: 'account_invitation',
  target_id: invitation.id,
  university_id: university.id,
  details: { role: 'owner', email },
});

console.log(`Owner invitation ready for ${email} (${university.name}). Sign up in the app with that email.`);
