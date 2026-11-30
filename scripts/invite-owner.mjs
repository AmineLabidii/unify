// Creates the owner's invitation: the root account that approves each university's first
// administration account. Run once, on a trusted machine (uses the secret keys):
//   OWNER_EMAIL=you@example.com UNIVERSITY_SLUG=insat npm run owner:invite
//
// With CLERK_SECRET_KEY in .env it also has Clerk email an invitation link, which opens
// APP_URL/accept-invite (APP_URL defaults to http://localhost:8081, the web dev server). The
// owner sets a password there and the account becomes the owner. That link is the only way in
// for an address that isn't a student address (the sign-up form takes student addresses only).
// Without the Clerk key, the owner must sign up in the app with a student address instead.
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

// Running it again reuses the open invitation (and re-sends the email), so it's safe to repeat.
const { data: open, error: openError } = await db
  .from('account_invitations')
  .select('id, role')
  .eq('email', email)
  .in('status', ['approved', 'sent'])
  .maybeSingle();
if (openError) {
  console.error('Could not read the invitations:', explain(openError));
  process.exit(1);
}
if (open && open.role !== 'owner') {
  console.error(`${email} already has an open ${open.role} invitation. Withdraw it in the admin console first.`);
  process.exit(1);
}
let invitation = open;
if (!invitation) {
  const { data, error } = await db
    .from('account_invitations')
    .insert({ email, role: 'owner', university_id: university.id, status: 'approved' })
    .select('id')
    .single();
  if (error) {
    console.error('Could not create the invitation:', explain(error));
    process.exit(1);
  }
  invitation = data;
  await db.from('audit_events').insert({
    action: 'invitation.created',
    target_type: 'account_invitation',
    target_id: invitation.id,
    university_id: university.id,
    details: { role: 'owner', email },
  });
}

const clerkKey = (env.CLERK_SECRET_KEY ?? '').trim();
if (!clerkKey) {
  console.log(`Owner invitation ready for ${email} (${university.name}).`);
  console.log('No CLERK_SECRET_KEY, so no email was sent: sign up in the app with that address (it must be a student address).');
  process.exit(0);
}
const appUrl = (env.APP_URL || 'http://localhost:8081').replace(/\/$/, '');
const clerk = await fetch('https://api.clerk.com/v1/invitations', {
  method: 'POST',
  headers: { Authorization: `Bearer ${clerkKey}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email_address: email,
    public_metadata: { unifyRole: 'owner', unifyInvitationId: invitation.id },
    redirect_url: `${appUrl}/accept-invite`,
    notify: true,
    ignore_existing: true,
    expires_in_days: 14,
  }),
}).catch((error) => ({ ok: false, status: 0, json: async () => ({ errors: [{ message: error.message }] }) }));
const body = await clerk.json().catch(() => ({}));
if (!clerk.ok) {
  console.error(`The invitation is saved, but Clerk didn't send the email: ${body?.errors?.[0]?.long_message ?? body?.errors?.[0]?.message ?? clerk.status}`);
  console.error('Check CLERK_SECRET_KEY (Clerk → API keys → Secret keys). Running this again is safe.');
  process.exit(1);
}
await db.from('account_invitations').update({ clerk_invitation_id: body.id, status: 'sent' }).eq('id', invitation.id);
console.log(`Owner invitation sent to ${email} (${university.name}). Open the email's link on this computer while the app runs (npm run web) and set a password.`);
