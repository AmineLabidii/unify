import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { Logo } from '@/components/brand/Logo';
import { Screen } from '@/components/layout/Screen';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { missingEnv } from '@/lib/env';

const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, monospace' });

/** Shown when public keys are missing. Written for the developer setting the app up. */
export function SetupScreen() {
  const { t } = useTranslation();
  return (
    <Screen width="reading" safeBottom>
      <View className="gap-6 pt-12">
        <Logo />
        <View className="gap-2">
          <Text variant="title" accessibilityRole="header">
            {t('setup.title')}
          </Text>
          <Text variant="body" tone="ink-2">
            {t('setup.body')}
          </Text>
        </View>
        <Surface className="gap-2 p-5">
          {missingEnv.map((name) => (
            <Text key={name} variant="body" selectable style={{ fontFamily: mono, letterSpacing: 0 }}>
              {name}=
            </Text>
          ))}
        </Surface>
        <Text variant="body" tone="ink-2">
          {t('setup.previewHint')}
        </Text>
        <Text variant="caption" tone="ink-3">
          {t('setup.guide')}
        </Text>
      </View>
    </Screen>
  );
}
