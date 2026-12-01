import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { RoleGate } from '@/components/auth/RoleGate';
import { useStackOptions } from '@/components/navigation/stackOptions';

/** Keeps the list under any screen opened directly (a link, a reload), so there's always a way back. */
export const unstable_settings = { anchor: 'index' };

export default function NewsStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <RoleGate role="admin">
      <Stack screenOptions={options}>
        <Stack.Screen name="index" options={{ headerShown: false, title: t('admin.tabs.news') }} />
        <Stack.Screen name="compose" options={{ title: t('posts.newNews') }} />
        <Stack.Screen name="[id]" options={{ title: t('admin.tabs.news') }} />
      </Stack>
    </RoleGate>
  );
}
