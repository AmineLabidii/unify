import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

/**
 * Native stack headers for pushed screens (settings, details): the platform's own back button
 * and edge-swipe, dressed in the app's ground colour and type.
 */
export function useStackOptions() {
  const { colors } = useTheme();
  return {
    headerShadowVisible: false,
    headerStyle: { backgroundColor: colors.ground },
    headerTitleStyle: { fontFamily: fonts.semibold, fontSize: 17, color: colors.ink },
    headerTintColor: colors['primary-text'],
    headerBackButtonDisplayMode: 'minimal' as const,
    contentStyle: { backgroundColor: colors.ground },
  };
}
