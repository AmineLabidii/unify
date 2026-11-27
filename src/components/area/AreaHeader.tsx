import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { useLayout } from '@/components/layout/useLayout';
import { Avatar } from '@/components/ui/Avatar';
import { useProfile } from '@/lib/profile';

/** Page title for staff areas. On phones it carries the avatar that opens Settings. */
export function AreaHeader({
  title,
  subtitle,
  settingsHref,
}: {
  title: string;
  subtitle?: string;
  settingsHref: Href;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { rail } = useLayout();
  const profile = useProfile();
  return (
    <ScreenHeader
      title={title}
      subtitle={subtitle}
      trailing={
        rail ? null : (
          <Avatar
            name={profile.data?.realName ?? profile.data?.email}
            onPress={() => router.push(settingsHref)}
            accessibilityLabel={t('home.accountButton')}
          />
        )
      }
    />
  );
}
