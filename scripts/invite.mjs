// Invites someone straight from a trusted machine (uses the secret keys in .env), for setup and
// demos: the owner, a university's first admin, a psychologist or a club account.
//
//   npm run invite -- --role owner        --email you@example.com      --university insat
//   npm run invite -- --role psychologist --email you+psy@gmail.com    --university demo --name "Dr. Leila B."
//   npm run invite -- --role club         --email you+club@gmail.com   --university demo --club "Robotics Club"
//   npm run invite -- --role admin        --email office@staff.example --university insat
//
// It saves the invitation in the database (the person gets that role at first sign-in) and, with
// CLERK_SECRET_KEY in .env, has Clerk email them a link to APP_URL/accept-invite, where they set a
// password. APP_URL defaults to http://localhost:8081 (npm run web). The link is the only way in
// for these accounts, because the sign-up form takes student addresses only. Running it again for
// the same person reuses the open invitation and re-sends the email.
//
// In the app, admins invite psychologists and approve club and admin applications themselves; this
// is for the first accounts, and for demo accounts at the demo university (npm run invite with
// your own address and a +tag, so the email reaches you).
import { explain, requireSettings, serviceClient } from './lib/service-client.mjs';

const env = process.env;
const ROLES = ['owner', 'admin', 'psychologist', 'club'];

function option(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? (process.argv[i + 1] ?? '').trim() : '';
}
// owner:invite keeps working with OWNER_EMAIL and UNIVERSITY_SLUG.
const role = option('role') || (env.OWNER_EMAIL ? 'owner' : '');
const email = (option('email') || (role === 'owner' ? env.OWNER_EMAIL ?? '' : '')).trim().toLowerCase();
const slug = option('university') || env.UNIVERSITY_SLUG || '';
const clubName = option('club');
const displayName = option('name') || (role === 'club' ? clubName : '');

if (!ROLES.includes(role) || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !slug || (role === 'club' && !clubName)) {
  console.error(
    'Usage: npm run invite -- --role owner|admin|psychologist|club --email someone@example.com --university <slug> [--club "<club name>"] [--name "<display name>"]',
  );
  process.exit(1);
}
requireSettings(['EXPO_PUBLIC_SUPABASE_URL']);
const db = serviceClient();
const fail = (what, error) => {
  console.error(`${what}: ${explain(error)}`);
  process.exit(1);
};

const { data: university, error: uniError } = await db.from('universities').select('id, name').eq('slug', slug).maybeSingle();
if (uniError) fail('Could not read the universities', uniError);
if (!university) {
  console.error(`No university with slug "${slug}". Add it with npm run db:seed (or the demo data) first.`);
  process.exit(1);
}

const { data: existing, error: profileError } = await db.from('user_profiles').select('role').eq('email', email).maybeSingle();
if (profileError) fail('Could not read the accounts', profileError);
if (existing) {
  console.error(`${email} already has an account (${existing.role}). Sign in with it instead.`);
  process.exit(1);
}

// A club account belongs to a club: use the one with that name at the university, or create it.
let clubId = null;
if (role === 'club') {
  const { data: club, error } = await db
    .from('clubs')
    .select('id, name')
    .eq('university_id', university.id)
    .ilike('name', clubName)
    .maybeSingle();
  if (error) fail('Could not read the clubs', error);
  if (club) clubId = club.id;
  else {
    const { data: created, error: createError } = await db
      .from('clubs')
      .insert({ university_id: university.id, name: clubName })
      .select('id')
      .single();
    if (createError) fail('Could not create the club', createError);
    clubId = created.id;
  }
}

// One open invitation per address: reuse it when it's for the same role.
const { data: open, error: openError } = await db
  .from('account_invitations')
  .select('id, role, university_id')
  .eq('email', email)
  .in('status', ['approved', 'sent'])
  .maybeSingle();
if (openError) fail('Could not read the invitations', openError);
if (open && (open.role !== role || open.university_id !== university.id)) {
  console.error(`${email} already has an open ${open.role} invitation elsewhere. Withdraw it in the admin console first.`);
  process.exit(1);
}
let invitation = open;
if (!invitation) {
  const { data, error } = await db
    .from('account_invitations')
    .insert({ email, role, university_id: university.id, display_name: displayName || null, club_id: clubId, status: 'approved' })
    .select('id')
    .single();
  if (error) fail('Could not create the invitation', error);
  invitation = data;
  const { error: auditError } = await db.from('audit_events').insert({
    action: 'invitation.created',
    target_type: 'account_invitation',
    target_id: invitation.id,
    university_id: university.id,
    details: { role, email, by: 'setup script' },
  });
  if (auditError) console.error('Saved, but the audit event failed:', explain(auditError));
}

const clerkKey = (env.CLERK_SECRET_KEY ?? '').trim();
if (!clerkKey) {
  console.log(`Invitation saved: ${email} becomes ${role} at ${university.name} on first sign-in.`);
  console.log('No CLERK_SECRET_KEY in .env, so no email was sent. Only a student address can sign up without the link.');
  process.exit(0);
}
const appUrl = (env.APP_URL || 'http://localhost:8081').replace(/\/$/, '');
const response = await fetch('https://api.clerk.com/v1/invitations', {
  method: 'POST',
  headers: { Authorization: `Bearer ${clerkKey}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email_address: email,
    public_metadata: { unifyRole: role, unifyInvitationId: invitation.id },
    redirect_url: `${appUrl}/accept-invite`,
    notify: true,
    ignore_existing: true,
    expires_in_days: 14,
  }),
}).catch((error) => ({ ok: false, status: 0, json: async () => ({ errors: [{ message: error.message }] }) }));
const body = await response.json().catch(() => ({}));
if (!response.ok) {
  const reason = body?.errors?.[0]?.long_message ?? body?.errors?.[0]?.message ?? response.status;
  console.error(`The invitation is saved, but Clerk didn't send the email: ${reason}`);
  console.error('Check CLERK_SECRET_KEY (Clerk → API keys → Secret keys). Running this again is safe.');
  process.exit(1);
}
const { error: markError } = await db
  .from('account_invitations')
  .update({ clerk_invitation_id: body.id, status: 'sent', sent_at: new Date().toISOString() })
  .eq('id', invitation.id);
if (markError) console.error('Sent, but not marked as sent:', explain(markError));
console.log(`Invitation emailed to ${email}: ${role} at ${university.name}${clubId ? ` (${clubName})` : ''}.`);
console.log(`Open the link on the computer running the app (${appUrl}) and set a password.`);
