import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { LogoMark } from '@/components/brand/Logo';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Shown while the session and profile load. Matches the native splash (the mark on the
 * ground colour). If loading drags on, it says so instead of spinning forever.
 */
export function SplashView() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [showSpinner, setShowSpinner] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const spinner = setTimeout(() => setShowSpinner(true), 600);
    const tooLong = setTimeout(() => setSlow(true), 9000);
    return () => {
      clearTimeout(spinner);
      clearTimeout(tooLong);
    };
  }, []);

  return (
    <View
      className="flex-1 items-center justify-center gap-6 bg-ground px-8"
      accessibilityLabel={t('common.loading')}
      accessibilityRole="progressbar"
    >
      <LogoMark size={56} />
      <View className="h-6">{showSpinner ? <ActivityIndicator color={colors['ink-3']} /> : null}</View>
      {slow ? (
        <View className="max-w-form items-center gap-1">
          <Text variant="body-strong" className="text-center">
            {t('problems.offlineTitle')}
          </Text>
          <Text variant="body" tone="ink-2" className="text-center">
            {t('problems.offlineBody')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
