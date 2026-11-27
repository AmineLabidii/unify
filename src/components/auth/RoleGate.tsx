import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { SplashView } from '@/components/system/SplashView';
import { useSession } from '@/lib/auth';
import { useProfile } from '@/lib/profile';
import { ROLE_HOME, type Role } from '@/lib/roles';

/**
 * Lets an area render only for its role. Everyone else is sent where they belong.
 * This is navigation, not security: Postgres RLS enforces access on every query.
 */
export function RoleGate({ role, children }: { role: Role | Role[]; children: ReactNode }) {
  const allowed = Array.isArray(role) ? role : [role];
  const session = useSession();
  const profile = useProfile();

  if (session.status === 'loading') return <SplashView />;
  if (session.status === 'signed-out') return <Redirect href="/welcome" />;
  if (profile.isPending) return <SplashView />;
  if (profile.isError) return <Redirect href="/" />; // the root gate explains the problem
  if (profile.data.status !== 'active') return <Redirect href="/account-status" />;
  if (!allowed.includes(profile.data.role)) return <Redirect href={ROLE_HOME[profile.data.role]} />;
  return <>{children}</>;
}
