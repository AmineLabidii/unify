import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { RoleGate } from '@/components/auth/RoleGate';
import { useStackOptions } from '@/components/navigation/stackOptions';

/** The club studio: one account per club, posting events to its university. */
export default function ClubLayout() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <RoleGate role="club">
      <Stack screenOptions={options}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="compose" options={{ title: t('posts.newEvent') }} />
        <Stack.Screen name="post/[id]" options={{ title: t('clubStudio.posts') }} />
        <Stack.Screen name="settings" options={{ title: t('settings.title') }} />
      </Stack>
    </RoleGate>
  );
}
