import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useStackOptions } from '@/components/navigation/stackOptions';

export default function ApplicationsStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ headerShown: false, title: t('admin.tabs.applications') }} />
      <Stack.Screen name="[id]" options={{ title: t('admin.review.title') }} />
    </Stack>
  );
}
