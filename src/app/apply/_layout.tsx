import { Stack } from 'expo-router';

import { useTheme } from '@/theme/ThemeProvider';

/** Applications are open to everyone, signed in or not, so this area has no guard. */
export default function ApplyLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ground } }} />
  );
}
