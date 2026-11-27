import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { RoleGate } from '@/components/auth/RoleGate';
import { useStackOptions } from '@/components/navigation/stackOptions';
import type { Role } from '@/lib/roles';

/** Navigator for a staff area: guarded by role, native headers for pushed screens. */
export function AreaStack({ role }: { role: Role }) {
  const { t } = useTranslation();
  const options = useStackOptions();
  return (
    <RoleGate role={role}>
      <Stack screenOptions={options}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ title: t('settings.title') }} />
      </Stack>
    </RoleGate>
  );
}
