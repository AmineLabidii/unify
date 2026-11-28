import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useStackOptions } from '@/components/navigation/stackOptions';

/** Keeps the list under any screen opened directly (a link, a reload), so there's always a way back. */
export const unstable_settings = { anchor: 'index' };

export default function StudyStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ headerShown: false, title: t('study.title') }} />
      <Stack.Screen name="folder/[id]" options={{ title: t('study.resources.title') }} />
      <Stack.Screen name="folder/new" options={{ title: t('study.resources.newFolder') }} />
      <Stack.Screen name="groups/new" options={{ title: t('study.groups.new') }} />
      <Stack.Screen name="focus" options={{ headerShown: false, title: t('study.focus.title') }} />
    </Stack>
  );
}
