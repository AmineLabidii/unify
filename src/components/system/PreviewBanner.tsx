import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Labels the dev preview so nobody mistakes its stand-in data for real data. A thin strip
 * across the top takes the status-bar inset, and the app below it gets a zero top inset, so
 * nothing is ever covered.
 */
export function PreviewFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1">
      <View
        className="flex-row items-center justify-center gap-2 bg-honey-soft px-4 pb-1.5"
        style={{ paddingTop: insets.top + 6 }}
      >
        <Icon name="info" size={14} color={colors.honey} weight="bold" />
        <Text variant="micro" tone="honey" numberOfLines={1}>
          {t('common.previewBanner')}
        </Text>
      </View>
      <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}>
        <View className="flex-1">{children}</View>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}
