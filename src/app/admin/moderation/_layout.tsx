import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { RoleGate } from '@/components/auth/RoleGate';
import { useStackOptions } from '@/components/navigation/stackOptions';

/** Keeps the list under any screen opened directly (a link, a reload), so there's always a way back. */
export const unstable_settings = { anchor: 'index' };

/** The owner moderates every university; a university's administration doesn't (decision 36). */
export default function ModerationStack() {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <RoleGate role="owner">
      <Stack screenOptions={options}>
        <Stack.Screen name="index" options={{ headerShown: false, title: t('admin.tabs.moderation') }} />
        <Stack.Screen name="posts" options={{ title: t('admin.moderation.postsTitle') }} />
        <Stack.Screen name="post/[id]" options={{ title: t('admin.moderation.postsTitle') }} />
        <Stack.Screen name="lost" options={{ title: t('admin.moderation.lostTitle') }} />
        <Stack.Screen name="folders" options={{ title: t('admin.moderation.foldersTitle') }} />
      </Stack>
    </RoleGate>
  );
}
