import { Redirect } from 'expo-router';

import { SplashView } from '@/components/system/SplashView';
import { useProfile } from '@/lib/profile';
import { ROLE_HOME } from '@/lib/roles';

/** The console opens where each role works: the owner on Applications, the administration on News. */
export default function AdminIndex() {
  const profile = useProfile();
  if (!profile.data) return <SplashView />;
  return <Redirect href={ROLE_HOME[profile.data.role]} />;
}
