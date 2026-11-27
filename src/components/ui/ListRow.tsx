import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type ListRowProps = {
  title: string;
  subtitle?: string;
  /** Leading icon, drawn inside a small soft tile. */
  icon?: IconName;
  /** Short value shown at the end (an email, a role). */
  value?: string;
  trailing?: ReactNode;
  onPress?: () => void;
  accessibilityHint?: string;
  /** Hairline under the row, for grouped lists. */
  divider?: boolean;
};

/** Settings-style row. Tappable rows get a chevron and a pressed state. */
export function ListRow({
  title,
  subtitle,
  icon,
  value,
  trailing,
  onPress,
  accessibilityHint,
  divider = false,
}: ListRowProps) {
  const { colors } = useTheme();

  const body = (
    <View className={cn('min-h-14 flex-row items-center gap-3 px-4 py-3', divider && 'border-b border-line')}>
      {icon ? (
        <View className="h-9 w-9 items-center justify-center rounded-sm bg-primary-soft" style={{ borderCurve: 'continuous' }}>
          <Icon name={icon} size={20} color={colors['on-primary-soft']} />
        </View>
      ) : null}
      <View className="flex-1 gap-0.5">
        <Text variant="body-strong">{title}</Text>
        {subtitle ? (
          <Text variant="caption" tone="ink-2">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="body" tone="ink-2" numberOfLines={1} className="max-w-[55%]">
          {value}
        </Text>
      ) : null}
      {trailing}
      {onPress ? <Icon name="forward" size={18} color={colors['ink-3']} /> : null}
    </View>
  );

  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      className="active:bg-surface-2"
    >
      {body}
    </Pressable>
  );
}
