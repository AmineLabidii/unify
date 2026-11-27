import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Health. Milestone 1 states the privacy promise the whole feature is built on. The check-in,
 * trends, consent and psychologist flow arrive in milestone 3.
 */
export default function Health() {
  const { t } = useTranslation();
  return (
    <Screen width="reading">
      <ScreenHeader title={t('health.title')} subtitle={t('health.subtitle')} />
      <Surface className="mt-6">
        <PromiseRow icon="shield" title={t('health.privateTitle')} body={t('health.privateBody')} divider />
        <PromiseRow icon="leaf" title={t('health.noLabelsTitle')} body={t('health.noLabelsBody')} />
      </Surface>
    </Screen>
  );
}

function PromiseRow({
  icon,
  title,
  body,
  divider = false,
}: {
  icon: IconName;
  title: string;
  body: string;
  divider?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View className={divider ? 'flex-row gap-4 border-b border-line p-5' : 'flex-row gap-4 p-5'}>
      <View
        className="h-11 w-11 items-center justify-center rounded-md bg-primary-soft"
        style={{ borderCurve: 'continuous' }}
      >
        <Icon name={icon} size={24} color={colors['on-primary-soft']} weight="duotone" />
      </View>
      <View className="flex-1 gap-1">
        <Text variant="body-strong">{title}</Text>
        <Text variant="body" tone="ink-2">
          {body}
        </Text>
      </View>
    </View>
  );
}
