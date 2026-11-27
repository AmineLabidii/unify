import { useQuery } from '@tanstack/react-query';

import { useSession } from './auth';
import { env } from './env';
import { isRole, type Role } from './roles';
import { supabase } from './supabase';

export type AccountStatus = 'active' | 'pending' | 'suspended' | 'revoked';

export type Profile = {
  id: string;
  role: Role;
  status: AccountStatus;
  email: string;
  realName: string | null;
  alias: string | null;
  useAlias: boolean;
  university: { id: string; name: string; shortName: string | null };
  /** Set for club accounts: the club this account speaks for. */
  club: { id: string; name: string } | null;
};

export type ProfileErrorCode =
  | 'email_domain_not_allowed'
  | 'email_claim_missing'
  | 'token_rejected'
  | 'schema_missing'
  | 'network'
  | 'unknown';

export class ProfileError extends Error {
  constructor(
    readonly code: ProfileErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'ProfileError';
  }
}

type RawProfile = {
  id: string;
  role: string;
  status: AccountStatus;
  email: string;
  real_name: string | null;
  alias: string | null;
  use_alias: boolean;
  university: { id: string; name: string; short_name: string | null };
  club: { id: string; name: string } | null;
};

function classify(error: { message?: string; code?: string }): ProfileErrorCode {
  const message = error.message ?? '';
  const code = error.code ?? '';
  if (message.includes('email_domain_not_allowed')) return 'email_domain_not_allowed';
  if (message.includes('email_claim_missing')) return 'email_claim_missing';
  if (message.includes('not_authenticated') || code.startsWith('PGRST30')) return 'token_rejected';
  if (code === 'PGRST202' || code === '42883' || code === '42P01') return 'schema_missing';
  if (/failed to fetch|network request failed|network/i.test(message)) return 'network';
  return 'unknown';
}

/** Synthetic profile for the dev preview (EXPO_PUBLIC_DEV_PREVIEW_ROLE). */
function previewProfile(role: Role): Profile {
  return {
    id: 'preview-user',
    role,
    status: 'active',
    email: 'preview@unify.local',
    realName: 'Yasmine Ben Salah',
    alias: null,
    useAlias: false,
    university: { id: 'preview', name: 'Preview University', shortName: 'Preview' },
    club: role === 'club' ? { id: 'preview-club', name: 'Preview Robotics Club' } : null,
  };
}

/**
 * Loads the signed-in user's profile, creating a student profile on first sign-in when the
 * email domain is on a university's allowlist. The database enforces every rule; see
 * public.ensure_my_profile() in supabase/migrations.
 */
async function fetchProfile(): Promise<Profile> {
  if (env.previewRole && env.previewRole !== 'signed-out') return previewProfile(env.previewRole);
  if (!supabase) throw new ProfileError('unknown', 'Supabase is not configured.');

  const { data, error } = await supabase.rpc('ensure_my_profile');
  if (error) throw new ProfileError(classify(error), error.message);

  const raw = data as RawProfile;
  if (!isRole(raw.role)) throw new ProfileError('unknown', `Unknown role: ${raw.role}`);
  return {
    id: raw.id,
    role: raw.role,
    status: raw.status,
    email: raw.email,
    realName: raw.real_name,
    alias: raw.alias,
    useAlias: raw.use_alias,
    university: {
      id: raw.university.id,
      name: raw.university.name,
      shortName: raw.university.short_name,
    },
    club: raw.club ? { id: raw.club.id, name: raw.club.name } : null,
  };
}

export function useProfile() {
  const session = useSession();
  const userId = session.status === 'signed-in' ? session.userId : null;
  return useQuery<Profile, Error>({
    queryKey: ['profile', userId],
    queryFn: fetchProfile,
    enabled: userId !== null,
    staleTime: 5 * 60_000,
    retry: (failures, error) =>
      error instanceof ProfileError && error.code === 'network' && failures < 3,
  });
}

/** The name to greet someone by: their alias if they chose one, else their first name. */
export function displayName(profile: Profile | undefined, fallback: string | null): string | null {
  if (profile?.useAlias && profile.alias) return profile.alias;
  const first = profile?.realName?.trim().split(/\s+/)[0];
  return first || fallback;
}
