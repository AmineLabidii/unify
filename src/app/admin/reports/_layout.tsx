import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useStackOptions } from '@/components/navigation/stackOptions';

/** Keeps the list under any screen opened directly (a link, a reload), so there's always a way back. */
export const unstable_settings = { anchor: 'index' };

export default function ReportsStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ headerShown: false, title: t('admin.tabs.reports') }} />
      <Stack.Screen name="[id]" options={{ title: t('admin.reports.title') }} />
      <Stack.Screen name="lost" options={{ title: t('admin.moderation.lostTitle') }} />
      <Stack.Screen name="folders" options={{ title: t('admin.moderation.foldersTitle') }} />
    </Stack>
  );
}
