import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/**
 * An empty list, said as an invitation (DESIGN.md: empty states are text, not cards). Above the
 * sentence sits a small cluster of mosaic tiles, the app's signature, with the list's icon on the
 * green one, so an empty screen still looks like Unify. The tiles are decoration only.
 */
export function EmptyState({ icon, children }: { icon: IconName; children: string }) {
  const { colors } = useTheme();
  const tile = (size: number, backgroundColor: string) => ({
    width: size,
    height: size,
    borderRadius: Math.round(size * 0.26),
    borderCurve: 'continuous' as const,
    backgroundColor,
  });
  return (
    <View className="items-center gap-4 px-6 py-10">
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ direction: 'ltr' }} className="flex-row items-end gap-1.5">
        <View className="items-end gap-1.5">
          <View style={tile(18, colors['accent-soft'])} />
          <View style={tile(26, colors.tint)} />
        </View>
        <View style={tile(48, colors['primary-soft'])} className="items-center justify-center">
          <Icon name={icon} size={24} color={colors['on-primary-soft']} weight="duotone" />
        </View>
        <View className="gap-1.5">
          <View style={tile(22, colors['surface-2'])} />
          <View style={tile(14, colors['primary-soft'])} />
        </View>
      </View>
      <Text variant="body" tone="ink-2" className="max-w-sm text-balance text-center">
        {children}
      </Text>
    </View>
  );
}
