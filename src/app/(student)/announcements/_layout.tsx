import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useStackOptions } from '@/components/navigation/stackOptions';

export default function AnnouncementsStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ headerShown: false, title: t('announcements.title') }} />
      <Stack.Screen name="[id]" options={{ title: t('announcements.title') }} />
      <Stack.Screen name="clubs" options={{ title: t('announcements.clubs.title') }} />
      <Stack.Screen name="club/[id]" options={{ title: t('announcements.clubs.title') }} />
    </Stack>
  );
}
