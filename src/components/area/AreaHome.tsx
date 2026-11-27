import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Logo } from '@/components/brand/Logo';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Avatar } from '@/components/ui/Avatar';
import { ListRow } from '@/components/ui/ListRow';
import { Notice } from '@/components/ui/Notice';
import { Surface } from '@/components/ui/Surface';
import { useProfile } from '@/lib/profile';

export type Area = 'admin' | 'care' | 'owner' | 'club';

/**
 * Landing screen for the staff areas. Milestone 1 confirms who is signed in and where;
 * milestone 2 (admin, owner, club) and milestone 3 (care) replace the notice with the tools.
 */
export function AreaHome({ area }: { area: Area }) {
  const { t } = useTranslation();
  const router = useRouter();
  const profile = useProfile();
  const university = profile.data?.university.name ?? '';
  const settings = `/${area}/settings` as Href;

  return (
    <Screen width="reading">
      <View className="pt-6">
        <Logo size={24} />
      </View>
      <ScreenHeader
        title={t(`areas.${area}.title`)}
        subtitle={t(`areas.${area}.body`, { university })}
        trailing={
          <Avatar
            name={profile.data?.realName ?? profile.data?.email}
            onPress={() => router.push(settings)}
            accessibilityLabel={t('home.accountButton')}
          />
        }
      />
      <Notice tone="info" className="mt-6">
        {t('areas.building')}
      </Notice>
      <Surface className="mt-6">
        <ListRow icon="user" title={t('settings.role')} value={profile.data ? t(`roles.${profile.data.role}`) : ''} divider />
        <ListRow icon="campus" title={t('settings.university')} value={university} divider />
        <ListRow icon="settings" title={t('settings.title')} onPress={() => router.push(settings)} />
      </Surface>
    </Screen>
  );
}
