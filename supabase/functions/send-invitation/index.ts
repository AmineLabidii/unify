// Unify · send-invitation
//
// Emails a Clerk invitation for an approved Unify invitation. It runs as the signed-in admin:
// the Supabase client below forwards their Clerk token, so Postgres (RLS + RPC checks)
// decides whether they may send it. Only the Clerk secret key lives here.
//
// Deploy (docs/SETUP.md, step 7):
//   npx supabase functions deploy send-invitation --no-verify-jwt
//   npx supabase secrets set CLERK_SECRET_KEY=sk_live_... APP_URL=https://your-web-app.example
// (--no-verify-jwt because the token is a Clerk token; Postgres verifies it on every query.)
import { createClient } from 'npm:@supabase/supabase-js@2';

import { publishableKey } from '../_shared/keys.mjs';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return reply({ error: 'method_not_allowed' }, 405);

  const authorization = request.headers.get('Authorization');
  if (!authorization) return reply({ error: 'not_allowed' }, 401);

  const { invitationId } = await request.json().catch(() => ({}) as Record<string, unknown>);
  if (typeof invitationId !== 'string') return reply({ error: 'invalid_input' }, 400);

  // The publishable key (or the legacy anon key) plus the admin's own token: Postgres sees the
  // admin, not the service role, so RLS and the RPC checks decide.
  const key = publishableKey((name: string) => Deno.env.get(name));
  if (!key) return reply({ error: 'function_unavailable' }, 500);
  const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });

  const { data: invitation, error } = await db.rpc('invitation_for_sending', { p_id: invitationId });
  if (error) {
    return reply({ error: error.message.includes('invitation_closed') ? 'invitation_closed' : 'not_allowed' }, 403);
  }

  const secret = Deno.env.get('CLERK_SECRET_KEY');
  if (!secret) return reply({ error: 'function_unavailable' }, 500);
  const appUrl = Deno.env.get('APP_URL')?.replace(/\/$/, '');

  const clerk = await fetch('https://api.clerk.com/v1/invitations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email_address: invitation.email,
      public_metadata: { unifyRole: invitation.role, unifyInvitationId: invitation.id },
      redirect_url: appUrl ? `${appUrl}/accept-invite` : undefined,
      notify: true,
      ignore_existing: true,
      expires_in_days: 14,
    }),
  });
  const body = await clerk.json().catch(() => ({}));
  if (!clerk.ok) {
    return reply({ error: 'clerk_rejected', detail: body?.errors?.[0]?.message ?? clerk.status }, 502);
  }

  const { error: markError } = await db.rpc('mark_invitation_sent', {
    p_id: invitation.id,
    p_clerk_invitation_id: body.id,
  });
  if (markError) return reply({ error: 'not_allowed' }, 403);

  return reply({ status: 'sent' });
});
