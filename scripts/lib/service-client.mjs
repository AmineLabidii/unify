// The Supabase client for local scripts that run with the project's secret key (never the app).
//
// The secret key (sb_secret_…, or the legacy service_role JWT) bypasses Row Level Security, so
// these scripts run only on a trusted machine. Either variable name works:
// SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY.
import { createClient } from '@supabase/supabase-js';

export function serviceKey(env = process.env) {
  return (env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

/** Exits with a plain message when a value is missing or is the wrong kind of key. */
export function requireSettings(names, env = process.env) {
  const missing = names.filter((name) => !(env[name] ?? '').trim());
  if (!serviceKey(env)) missing.push('SUPABASE_SERVICE_ROLE_KEY (the secret key, sb_secret_…)');
  if (missing.length) {
    console.error(`Missing: ${missing.join(', ')} (put them in .env, or pass them on the command line)`);
    process.exit(1);
  }
  const key = serviceKey(env);
  if (key.startsWith('sb_publishable_') || key.startsWith('pk_') || key.startsWith('sk_')) {
    console.error(
      'SUPABASE_SERVICE_ROLE_KEY holds the wrong key. Use the Supabase secret key (sb_secret_…), from Supabase → Project Settings → API keys.',
    );
    process.exit(1);
  }
}

export function serviceClient(env = process.env) {
  return createClient(env.EXPO_PUBLIC_SUPABASE_URL, serviceKey(env), { auth: { persistSession: false } });
}

/** Turns a Supabase error into the step of docs/SETUP.md that fixes it. */
export function explain(error) {
  const message = error?.message ?? String(error);
  if (/permission denied/i.test(message)) {
    return `${message}\n→ The database is missing its grants. Apply every migration in supabase/migrations, including 20261205000100_explicit_grants.sql (docs/SETUP.md, step 4).`;
  }
  if (/does not exist|could not find the table|schema cache/i.test(message)) {
    return `${message}\n→ The tables aren't there yet. Apply the migrations first (docs/SETUP.md, step 4).`;
  }
  if (/invalid api key|unregistered api key|jwt|401/i.test(message)) {
    return `${message}\n→ Check SUPABASE_SERVICE_ROLE_KEY: it must be this project's secret key (sb_secret_…).`;
  }
  return message;
}
