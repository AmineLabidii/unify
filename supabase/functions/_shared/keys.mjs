// Unify · the project's API keys inside Edge Functions.
//
// Supabase puts the project's keys in every function's environment. Projects made since late
// 2025 only have the newer keys, each variable holding a JSON object of named keys:
//   SUPABASE_PUBLISHABLE_KEYS  {"default": "sb_publishable_..."}   acts as the caller (RLS applies)
//   SUPABASE_SECRET_KEYS       {"default": "sb_secret_..."}        acts as the service role
// Older projects also have the legacy JWT keys SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY,
// which Supabase retires at the end of 2026. These helpers prefer the new keys and fall back to
// the legacy ones, so the functions run on either kind of project.
//
// `env` is a lookup function: (name) => value, i.e. `(name) => Deno.env.get(name)` in a function.
// Plain JavaScript, so the tests run it in Node (supabase/tests/function-keys.test.mjs).

/** Every key in a variable: a JSON object (or array) of keys, or one key on its own. */
export function keysIn(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return [];
  const text = raw.trim();
  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      const values = Array.isArray(parsed) ? parsed : Object.values(parsed ?? {});
      return values.filter((value) => typeof value === 'string' && value.trim() !== '').map((value) => value.trim());
    } catch {
      return [];
    }
  }
  return [text];
}

/** The `default` key of a variable of named keys, else its first key. */
function preferredKey(raw) {
  if (typeof raw === 'string' && raw.trim().startsWith('{')) {
    try {
      const named = JSON.parse(raw);
      if (typeof named?.default === 'string' && named.default.trim() !== '') return named.default.trim();
    } catch {
      return null;
    }
  }
  return keysIn(raw)[0] ?? null;
}

/** The key that makes requests as the caller, so RLS applies: publishable, else legacy anon. */
export function publishableKey(env) {
  return (
    preferredKey(env('SUPABASE_PUBLISHABLE_KEYS')) ??
    preferredKey(env('SUPABASE_PUBLISHABLE_KEY')) ??
    preferredKey(env('SUPABASE_ANON_KEY')) ??
    ''
  );
}

/** The key that makes requests as the service role (no RLS): secret, else legacy service_role. */
export function secretKey(env) {
  return (
    preferredKey(env('SUPABASE_SECRET_KEYS')) ??
    preferredKey(env('SUPABASE_SECRET_KEY')) ??
    preferredKey(env('SUPABASE_SERVICE_ROLE_KEY')) ??
    ''
  );
}

/** Every key that proves the caller is trusted server code: each secret key, and the legacy one. */
export function secretKeys(env) {
  return [
    ...keysIn(env('SUPABASE_SECRET_KEYS')),
    ...keysIn(env('SUPABASE_SECRET_KEY')),
    ...keysIn(env('SUPABASE_SERVICE_ROLE_KEY')),
  ];
}

/** Compares two strings in time that doesn't depend on where they differ. */
export function sameSecret(given, expected) {
  if (typeof given !== 'string' || typeof expected !== 'string' || expected === '') return false;
  let difference = given.length ^ expected.length;
  for (let i = 0; i < expected.length; i += 1) {
    difference |= (given.charCodeAt(i) || 0) ^ expected.charCodeAt(i);
  }
  return difference === 0;
}

/**
 * Is this request from the database webhook? It must carry the shared secret
 * (x-unify-webhook-secret: PUSH_WEBHOOK_SECRET), or one of the project's secret keys, either on
 * the `apikey` header or as `Authorization: Bearer <key>` (what the dashboard's "add auth header"
 * option sends).
 */
export function fromWebhook(headers, env) {
  const shared = env('PUSH_WEBHOOK_SECRET');
  if (shared && sameSecret(headers.get('x-unify-webhook-secret') ?? '', shared)) return true;

  const apikey = headers.get('apikey') ?? '';
  const bearer = (headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  return secretKeys(env).some((key) => sameSecret(apikey, key) || sameSecret(bearer, key));
}
