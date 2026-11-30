import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { Icon, type IconName } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { TextLink } from '@/components/ui/TextLink';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import type { ColorToken } from '@/theme/tokens';

type Option = {
  key: 'student' | 'club' | 'admin' | 'psychologist';
  icon: IconName;
  tile: string;
  ink: ColorToken;
  href: Href;
};

const OPTIONS: Option[] = [
  { key: 'student', icon: 'study', tile: 'bg-primary-soft', ink: 'on-primary-soft', href: '/sign-up' },
  { key: 'club', icon: 'users', tile: 'bg-accent-soft', ink: 'on-accent-soft', href: '/apply/club' },
  { key: 'admin', icon: 'announcements', tile: 'bg-sea-soft', ink: 'sea', href: '/apply/admin' },
  { key: 'psychologist', icon: 'care', tile: 'bg-honey-soft', ink: 'honey', href: '/apply/psychologist' },
];

/**
 * Which account? Students sign up straight away; clubs, administration and psychologists apply
 * and are checked by the university first (docs/BRIEF.md → Owner additions).
 */
export default function CreateAccount() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <AuthScaffold back>
      <View className="gap-6 pt-4">
        <View className="gap-2">
          <Text variant="title" accessibilityRole="header">
            {t('accountType.title')}
          </Text>
          <Text variant="body" tone="ink-2">
            {t('accountType.subtitle')}
          </Text>
        </View>

        <Surface>
          {OPTIONS.map((option, index) => (
            <PressableScale
              key={option.key}
              accessibilityRole="button"
              onPress={() => router.push(option.href)}
              scaleTo={0.985}
              className={cn(
                'min-h-20 flex-row items-center gap-4 px-4 py-4 hover:bg-surface-2/60 active:bg-surface-2',
                index < OPTIONS.length - 1 && 'border-b border-line',
              )}
            >
              <View
                className={cn('h-12 w-12 items-center justify-center rounded-md', option.tile)}
                style={{ borderCurve: 'continuous' }}
              >
                <Icon name={option.icon} size={24} color={colors[option.ink]} weight="duotone" />
              </View>
              <View className="flex-1 gap-0.5">
                <Text variant="subheading">{t(`accountType.${option.key}.title`)}</Text>
                <Text variant="caption" tone="ink-2">
                  {t(`accountType.${option.key}.body`)}
                </Text>
              </View>
              <Icon name="forward" size={18} color={colors['ink-3']} />
            </PressableScale>
          ))}
        </Surface>

        <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-1">
          <Text variant="body" tone="ink-2">
            {t('accountType.haveAccount')}
          </Text>
          <TextLink onPress={() => router.replace('/sign-in')}>{t('accountType.signIn')}</TextLink>
        </View>
      </View>
    </AuthScaffold>
  );
}
