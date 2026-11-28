import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useStackOptions } from '@/components/navigation/stackOptions';

/** Keeps the list under any screen opened directly (a link, a reload), so there's always a way back. */
export const unstable_settings = { anchor: 'index' };

export default function PeopleStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ headerShown: false, title: t('care.tabs.people') }} />
      <Stack.Screen name="[id]" options={{ title: t('care.case.title') }} />
      <Stack.Screen name="reach" options={{ title: t('care.reach.title') }} />
    </Stack>
  );
}
