import { Redirect } from 'expo-router';

import { ProblemView } from '@/components/system/ProblemView';
import { SplashView } from '@/components/system/SplashView';
import { useSession } from '@/lib/auth';
import { ProfileError, useProfile } from '@/lib/profile';
import { ROLE_HOME } from '@/lib/roles';

/**
 * Entry point: decides where each person belongs.
 * Signed out → welcome. Signed in → profile (created on first sign-in for allowlisted student
 * emails) → their role's home, or a screen that explains what's wrong.
 */
export default function Gate() {
  const session = useSession();
  const profile = useProfile();

  if (session.status === 'loading') return <SplashView />;
  if (session.status === 'signed-out') return <Redirect href="/welcome" />;
  if (profile.isPending) return <SplashView />;

  if (profile.isError) {
    if (profile.error instanceof ProfileError && profile.error.code === 'email_domain_not_allowed') {
      return <Redirect href="/not-eligible" />;
    }
    return <ProblemView error={profile.error} onRetry={() => profile.refetch()} />;
  }

  if (profile.data.status !== 'active') return <Redirect href="/account-status" />;
  return <Redirect href={ROLE_HOME[profile.data.role]} />;
}
