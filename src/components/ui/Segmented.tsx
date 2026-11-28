import { View } from 'react-native';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import { elevation } from '@/theme/tokens';

import { useLayout } from '@/components/layout/useLayout';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

/**
 * shortLabel is shown on narrow screens. The accessible name always contains the visible words
 * (WCAG 2.5.3, so voice control works) and the full label when it differs.
 */
type Option<T extends string> = { value: T; label: string; shortLabel?: string; icon?: IconName };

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
  const { width } = useLayout();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="flex-row gap-1 rounded-md bg-surface-2 p-1"
      style={{ borderCurve: 'continuous' }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const shown = option.shortLabel && width < 600 ? option.shortLabel : option.label;
        const name = option.label.toLowerCase().includes(shown.toLowerCase()) ? option.label : `${shown}, ${option.label}`;
        return (
          <PressableScale
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={name}
            aria-checked={selected}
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
              {shown}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}
