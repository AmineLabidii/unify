import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useStackOptions } from '@/components/navigation/stackOptions';

export default function PeopleStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ headerShown: false, title: t('admin.tabs.people') }} />
      <Stack.Screen name="invite" options={{ title: t('admin.invite.title') }} />
      <Stack.Screen name="[userId]" options={{ title: t('admin.account.title') }} />
    </Stack>
  );
}
