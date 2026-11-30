import { isRole, type Role } from './roles';

/**
 * Public runtime configuration.
 *
 * Expo inlines EXPO_PUBLIC_* variables into the app bundle at build time, so anything here is
 * visible to users. Never put a secret here. Secrets (CLERK_SECRET_KEY,
 * SUPABASE_SERVICE_ROLE_KEY) belong in Supabase Edge Function secrets and local scripts only.
 *
 * Each variable must be read as `process.env.EXPO_PUBLIC_X` (no destructuring) for Expo to
 * inline it.
 */
const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '';
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
// Supabase's publishable key (sb_publishable_…) or, on older projects, the anon key. Either name works.
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';
const rawPreviewRole = process.env.EXPO_PUBLIC_DEV_PREVIEW_ROLE ?? '';

/**
 * Development-only preview: renders the real screens with a local stand-in session and no
 * backend, so the team can work on UI before keys exist. Use a role name for the signed-in
 * screens, or "signed-out" for welcome and sign-in. `__DEV__` is false in every production
 * build, so this can never ship.
 */
export type PreviewRole = Role | 'signed-out';
const previewRole: PreviewRole | null =
  __DEV__ && (isRole(rawPreviewRole) || rawPreviewRole === 'signed-out') ? rawPreviewRole : null;

export const env = {
  clerkPublishableKey,
  supabaseUrl,
  supabaseAnonKey,
  previewRole,
} as const;

export const missingEnv: string[] = [
  clerkPublishableKey ? null : 'EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY',
  supabaseUrl ? null : 'EXPO_PUBLIC_SUPABASE_URL',
  supabaseAnonKey ? null : 'EXPO_PUBLIC_SUPABASE_ANON_KEY',
].filter((name): name is string => name !== null);

/** True when the app can talk to Clerk and Supabase, or runs in dev preview. */
export const canStart = missingEnv.length === 0 || previewRole !== null;
