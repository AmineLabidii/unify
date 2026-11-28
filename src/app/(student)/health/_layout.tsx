import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useStackOptions } from '@/components/navigation/stackOptions';

/** Keeps the list under any screen opened directly (a link, a reload), so there's always a way back. */
export const unstable_settings = { anchor: 'index' };

export default function HealthStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ headerShown: false, title: t('health.title') }} />
      <Stack.Screen name="trends" options={{ title: t('health.trends.title') }} />
      <Stack.Screen name="sharing" options={{ title: t('health.sharing.title') }} />
      <Stack.Screen name="support" options={{ title: t('health.support.title') }} />
      <Stack.Screen name="outreach/[id]" options={{ title: t('health.outreach.title') }} />
    </Stack>
  );
}
