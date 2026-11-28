import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useStackOptions } from '@/components/navigation/stackOptions';

export default function ReportsStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ headerShown: false, title: t('admin.tabs.reports') }} />
      <Stack.Screen name="[id]" options={{ title: t('admin.reports.title') }} />
    </Stack>
  );
}
