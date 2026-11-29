import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useOnline } from '@/lib/query';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * A quiet strip across the top while the device is offline. Screens keep what was saved on the
 * device (News, Home, Campus, Study), and this says why nothing new arrives. Like the preview
 * strip, it takes the status-bar inset and the app below gets a zero top inset. The tree stays
 * the same online and offline, so losing the connection never resets a screen.
 */
export function OfflineFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const online = useOnline();
  const live = Platform.OS === 'web' ? ({ 'aria-live': 'polite' } as object) : null;

  return (
    <View className="flex-1">
      <View accessibilityLiveRegion="polite" {...live}>
        {online ? null : (
          <View
            className="flex-row items-center justify-center gap-2 bg-surface-2 px-4 pb-1.5"
            style={{ paddingTop: insets.top + 6 }}
          >
            <Icon name="offline" size={14} color={colors['ink-2']} weight="bold" />
            <Text variant="micro" tone="ink-2" numberOfLines={2} className="shrink text-center">
              {t('common.offline')}
            </Text>
          </View>
        )}
      </View>
      <SafeAreaInsetsContext.Provider value={online ? insets : { ...insets, top: 0 }}>
        <View className="flex-1">{children}</View>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}
