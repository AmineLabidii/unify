import { Redirect, Stack } from 'expo-router';

import { SplashView } from '@/components/system/SplashView';
import { useSession } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';

/** Signed-out screens. Anyone signed in is sent to the gate, which routes them by role. */
export default function AuthLayout() {
  const session = useSession();
  const { colors } = useTheme();

  if (session.status === 'loading') return <SplashView />;
  if (session.status === 'signed-in') return <Redirect href="/" />;

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ground } }}
    />
  );
}
