// Creates the owner's invitation: the root account that approves each university's first
// administration account. Run once, on a trusted machine (uses the secret key):
//   OWNER_EMAIL=you@example.com UNIVERSITY_SLUG=insat npm run owner:invite
// Then sign up in the app with that email; the account becomes the owner.
import { explain, requireSettings, serviceClient } from './lib/service-client.mjs';

const env = process.env;
requireSettings(['EXPO_PUBLIC_SUPABASE_URL', 'OWNER_EMAIL', 'UNIVERSITY_SLUG']);

const db = serviceClient();
const email = env.OWNER_EMAIL.trim().toLowerCase();

const { data: university, error: uniError } = await db
  .from('universities')
  .select('id, name')
  .eq('slug', env.UNIVERSITY_SLUG)
  .single();
if (uniError || !university) {
  console.error(
    uniError && uniError.code !== 'PGRST116'
      ? `Could not read the universities: ${explain(uniError)}`
      : `No university with slug "${env.UNIVERSITY_SLUG}". Run npm run db:seed first.`,
  );
  process.exit(1);
}

const { data: invitation, error } = await db
  .from('account_invitations')
  .insert({ email, role: 'owner', university_id: university.id, status: 'approved' })
  .select('id')
  .single();
if (error) {
  console.error('Could not create the invitation:', explain(error));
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
