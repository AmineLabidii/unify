import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { RoleGate } from '@/components/auth/RoleGate';
import { useStackOptions } from '@/components/navigation/stackOptions';

/** Keeps the list under any screen opened directly (a link, a reload), so there's always a way back. */
export const unstable_settings = { anchor: 'index' };

export default function PeopleStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <RoleGate role="owner">
      <Stack screenOptions={options}>
        <Stack.Screen name="index" options={{ headerShown: false, title: t('admin.tabs.people') }} />
        <Stack.Screen name="invite" options={{ title: t('admin.invite.title') }} />
        <Stack.Screen name="[userId]" options={{ title: t('admin.account.title') }} />
      </Stack>
    </RoleGate>
  );
}
