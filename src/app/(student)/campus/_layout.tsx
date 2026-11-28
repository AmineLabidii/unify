import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useStackOptions } from '@/components/navigation/stackOptions';

export default function CampusStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ headerShown: false, title: t('campus.title') }} />
      <Stack.Screen name="item/[id]" options={{ title: t('campus.lostFound.title') }} />
      <Stack.Screen name="post" options={{ title: t('campus.lost.postTitle') }} />
      <Stack.Screen name="report/[id]" options={{ title: t('campus.reports.title') }} />
      <Stack.Screen name="report/new" options={{ title: t('campus.report.newTitle') }} />
    </Stack>
  );
}
