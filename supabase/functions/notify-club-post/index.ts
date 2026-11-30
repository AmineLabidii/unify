// Unify · notify-club-post
//
// Sends a push notification to a club's followers when the club publishes a post. A Supabase
// database webhook calls it for every new row in public.announcements; it ignores anything that
// isn't a published club post. The database decides who gets it (claim_club_post_push: followers
// at the same university, active students, each post once), and the message carries only the
// club's name and the post's title. Nothing about health ever goes through here.
//
// Deploy and connect (docs/SETUP.md, step 12):
//   npx supabase functions deploy notify-club-post --no-verify-jwt
//   npx supabase secrets set PUSH_WEBHOOK_SECRET=<a long random string>
//   (optional) npx supabase secrets set EXPO_ACCESS_TOKEN=<token>   if Expo push security is on
// Then Database → Webhooks → new webhook on public.announcements, INSERT, type "Supabase Edge
// Functions" → notify-club-post, with the HTTP header x-unify-webhook-secret: <the same string>.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { fromWebhook, secretKey } from '../_shared/keys.mjs';
import { buildMessages, inBatches, newClubPost, unregisteredTokens } from './messages.mjs';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return reply({ error: 'method_not_allowed' }, 405);

  // Only the webhook may call this: with the shared secret, or with one of the project's secret
  // keys (on `apikey`, or as a Bearer token when the dashboard adds the auth header).
  const env = (name: string) => Deno.env.get(name);
  if (!fromWebhook(request.headers, env)) return reply({ error: 'not_allowed' }, 401);
  const serviceKey = secretKey(env);
  if (!serviceKey) return reply({ error: 'function_unavailable' }, 500);

  const post = newClubPost(await request.json().catch(() => null));
  if (!post) return reply({ skipped: 'not_a_new_club_post' });

  const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', serviceKey, { auth: { persistSession: false } });
  const { data: push, error } = await db.rpc('claim_club_post_push', { p_post: post.id });
  if (error) return reply({ error: 'claim_failed', detail: error.message }, 500);
  if (!push) return reply({ skipped: 'already_sent_or_not_eligible' });

  const expoToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (expoToken) headers.Authorization = `Bearer ${expoToken}`;

  const messages = buildMessages(push);
  const gone: string[] = [];
  let failedBatches = 0;
  for (const batch of inBatches(messages)) {
    const response = await fetch(EXPO_PUSH_URL, { method: 'POST', headers, body: JSON.stringify(batch) }).catch(() => null);
    if (!response?.ok) {
      failedBatches += 1;
      continue;
    }
    gone.push(...unregisteredTokens(batch, await response.json().catch(() => null)));
  }
  if (gone.length) await db.rpc('forget_push_tokens', { p_tokens: gone });

  return reply({ sent: messages.length, forgotten: gone.length, failedBatches });
});
