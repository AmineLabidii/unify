// The Edge Functions find the project's API keys on new projects (publishable and secret keys
// only, as JSON objects of named keys) and on older ones (legacy anon and service_role JWTs), and
// the push function trusts only the webhook.
// Run: npm run test:db
import { fromWebhook, keysIn, publishableKey, sameSecret, secretKey, secretKeys } from '../functions/_shared/keys.mjs';
import { createChecks } from './harness.mjs';

const { check, done } = createChecks();
const environment = (values) => (name) => values[name];

// A project made since late 2025: only the new keys, as named JSON objects.
const newProject = environment({
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: 'sb_publishable_new', web: 'sb_publishable_web' }),
  SUPABASE_SECRET_KEYS: JSON.stringify({ automations: 'sb_secret_automations', default: 'sb_secret_new' }),
});
// An older project: legacy keys only.
const oldProject = environment({
  SUPABASE_ANON_KEY: 'eyJ.anon.legacy',
  SUPABASE_SERVICE_ROLE_KEY: 'eyJ.service.legacy',
});
// A project in between: both kinds.
const bothKinds = environment({
  SUPABASE_ANON_KEY: 'eyJ.anon.legacy',
  SUPABASE_SERVICE_ROLE_KEY: 'eyJ.service.legacy',
  SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: 'sb_publishable_new' }),
  SUPABASE_SECRET_KEYS: JSON.stringify({ default: 'sb_secret_new' }),
});

// ── Reading the keys ─────────────────────────────────────────────────────────
check('new project: the publishable key named default', publishableKey(newProject) === 'sb_publishable_new', publishableKey(newProject));
check('new project: the secret key named default, whatever the order', secretKey(newProject) === 'sb_secret_new', secretKey(newProject));
check('older project: the legacy anon key', publishableKey(oldProject) === 'eyJ.anon.legacy');
check('older project: the legacy service_role key', secretKey(oldProject) === 'eyJ.service.legacy');
check('both kinds: the new keys win', publishableKey(bothKinds) === 'sb_publishable_new' && secretKey(bothKinds) === 'sb_secret_new');
check('no keys at all: empty, so the function can answer that it is unavailable', publishableKey(environment({})) === '' && secretKey(environment({})) === '');
check(
  'a single key in the singular variables also works',
  publishableKey(environment({ SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_one' })) === 'sb_publishable_one' &&
    secretKey(environment({ SUPABASE_SECRET_KEY: 'sb_secret_one' })) === 'sb_secret_one',
);
check(
  'named keys without a default: the first one',
  secretKey(environment({ SUPABASE_SECRET_KEYS: JSON.stringify({ automations: 'sb_secret_a' }) })) === 'sb_secret_a',
);
check('broken JSON gives no key instead of the JSON text', secretKey(environment({ SUPABASE_SECRET_KEYS: '{"default": ' })) === '');
check(
  'empty variables are skipped',
  publishableKey(environment({ SUPABASE_PUBLISHABLE_KEYS: '', SUPABASE_PUBLISHABLE_KEY: ' ', SUPABASE_ANON_KEY: 'eyJ.anon' })) === 'eyJ.anon' &&
    secretKey(environment({ SUPABASE_SECRET_KEYS: '{}', SUPABASE_SERVICE_ROLE_KEY: 'eyJ.service' })) === 'eyJ.service',
);
check('keysIn reads arrays, objects and single keys', keysIn('["a","b"]').join() === 'a,b' && keysIn('{"x":"c"}').join() === 'c' && keysIn(' d ').join() === 'd' && keysIn(undefined).length === 0);
check('every secret key counts as trusted', secretKeys(bothKinds).sort().join() === 'eyJ.service.legacy,sb_secret_new');

// ── Who may call the push function ───────────────────────────────────────────
const withSecret = environment({ PUSH_WEBHOOK_SECRET: 'a-long-shared-secret', SUPABASE_SECRET_KEYS: JSON.stringify({ default: 'sb_secret_new' }) });
const headers = (values) => new Headers(values);
check('the webhook with the shared secret', fromWebhook(headers({ 'x-unify-webhook-secret': 'a-long-shared-secret' }), withSecret));
check('a wrong shared secret', !fromWebhook(headers({ 'x-unify-webhook-secret': 'a-long-shared-secreT' }), withSecret));
check('a prefix of the shared secret', !fromWebhook(headers({ 'x-unify-webhook-secret': 'a-long' }), withSecret));
check('the secret key on apikey', fromWebhook(headers({ apikey: 'sb_secret_new' }), withSecret));
check('the secret key as a Bearer token', fromWebhook(headers({ Authorization: 'Bearer sb_secret_new' }), withSecret));
check('the legacy service key as a Bearer token on an older project', fromWebhook(headers({ Authorization: 'Bearer eyJ.service.legacy' }), oldProject));
check('the publishable key is not enough', !fromWebhook(headers({ apikey: 'sb_publishable_new', Authorization: 'Bearer sb_publishable_new' }), newProject));
check("a student's token is not enough", !fromWebhook(headers({ Authorization: 'Bearer eyJhbGciOiJSUzI1NiJ9.student.sig' }), withSecret));
check('no headers at all', !fromWebhook(headers({}), withSecret));
check('no shared secret set: an empty header does not match', !fromWebhook(headers({ 'x-unify-webhook-secret': '' }), newProject));
check('no keys at all: nobody is trusted', !fromWebhook(headers({ apikey: '', Authorization: 'Bearer ' }), environment({})));
check('sameSecret rejects different lengths and empty secrets', !sameSecret('abc', 'abcd') && !sameSecret('', '') && sameSecret('abc', 'abc'));

done();
