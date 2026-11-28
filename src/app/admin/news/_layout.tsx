import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useStackOptions } from '@/components/navigation/stackOptions';

export default function NewsStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ headerShown: false, title: t('admin.tabs.news') }} />
      <Stack.Screen name="compose" options={{ title: t('posts.newNews') }} />
      <Stack.Screen name="[id]" options={{ title: t('admin.tabs.news') }} />
    </Stack>
  );
}
