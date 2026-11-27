import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useSession } from '@/lib/auth';
import { displayName, useProfile } from '@/lib/profile';

/** Rail footer: who is signed in, and the way to settings. */
export function AccountButton({ settingsHref }: { settingsHref: Href }) {
  const { t } = useTranslation();
  const router = useRouter();
  const session = useSession();
  const profile = useProfile();
  const name =
    displayName(profile.data, session.status === 'signed-in' ? session.firstName : null) ??
    profile.data?.email ??
    '';

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={t('home.accountButton')}
      onPress={() => router.push(settingsHref)}
      scaleTo={0.98}
      className="flex-row items-center gap-3 rounded-md p-2 hover:bg-surface/60 active:bg-surface/80"
      style={{ borderCurve: 'continuous' }}
    >
      <Avatar name={profile.data?.realName ?? name} />
      <View className="flex-1">
        <Text variant="label" numberOfLines={1}>
          {name}
        </Text>
        <Text variant="caption" tone="ink-2" numberOfLines={1}>
          {profile.data ? t(`roles.${profile.data.role}`) : ''}
        </Text>
      </View>
    </PressableScale>
  );
}
