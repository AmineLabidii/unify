import { View } from 'react-native';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import { elevation } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Option<T extends string> = { value: T; label: string; icon?: IconName };

type SegmentedProps<T extends string> = {
  /** Read by screen readers as the group's name. */
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** A row of mutually exclusive options (theme, language, announcement stream). */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  const { colors, scheme } = useTheme();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="flex-row gap-1 rounded-md bg-surface-2 p-1"
      style={{ borderCurve: 'continuous' }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <PressableScale
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            containerStyle={{ flex: 1 }}
            className={cn(
              'min-h-11 flex-row items-center justify-center gap-2 rounded-sm px-3',
              selected ? 'bg-surface' : 'active:bg-surface/60',
            )}
            style={[
              { borderCurve: 'continuous' },
              selected ? { boxShadow: elevation('raised', scheme) } : null,
            ]}
          >
            {option.icon ? (
              <Icon
                name={option.icon}
                size={18}
                weight={selected ? 'fill' : 'regular'}
                color={selected ? colors['primary-text'] : colors['ink-2']}
              />
            ) : null}
            <Text variant="label" tone={selected ? 'ink' : 'ink-2'} numberOfLines={1}>
              {option.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}
