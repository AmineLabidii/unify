import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { getAccessToken } from './auth';
import { env } from './env';

/**
 * One Supabase client for the whole app. It sends the signed-in user's Clerk session token
 * with every request; Postgres RLS reads the Clerk user ID from auth.jwt()->>'sub'.
 * Signed out, requests go with the anon key and RLS only allows public reads.
 *
 * Null when Supabase isn't configured (dev preview); call sites handle that.
 */
export const supabase: SupabaseClient | null =
  env.supabaseUrl && env.supabaseAnonKey
    ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
        accessToken: async () => (await getAccessToken()) ?? null,
      })
    : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error('Supabase is not configured (see docs/SETUP.md).');
  return supabase;
}
