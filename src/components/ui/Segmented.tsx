import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { elevation, motion } from '@/theme/tokens';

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

/**
 * The white raised thumb behind the selected option. It grows in on the indicator spring while
 * the previous one fades, like the tab bar's pill, so a switch reads as one movement and works the
 * same in both reading directions. Reduced Motion switches it instantly.
 */
function Thumb({ selected }: { selected: boolean }) {
  const { colors, scheme } = useTheme();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    const target = selected ? 1 : 0;
    progress.set(reduceMotion ? target : withSpring(target, motion.indicator));
  }, [selected, reduceMotion, progress]);
  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: 0.92 + 0.08 * progress.get() }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { borderRadius: 12, borderCurve: 'continuous', backgroundColor: colors.surface, boxShadow: elevation('raised', scheme) },
        style,
      ]}
    />
  );
}

/** A row of mutually exclusive options (theme, language, announcement stream). */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  const { colors } = useTheme();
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
            // The hover and press tints stay on every option (the thumb covers them once selected):
            // NativeWind keeps stale styles when a mounted component gains or loses interaction
            // modifiers, which left the newly selected label in the muted colour.
            className="min-h-11 flex-row items-center justify-center gap-2 rounded-sm px-3 hover:bg-surface/50 active:bg-surface/60"
            style={{ borderCurve: 'continuous' }}
          >
            <Thumb selected={selected} />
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
