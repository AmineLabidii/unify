import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import { motion, type ColorToken } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text, type Tone } from './Text';

/** band and band-ghost sit on the deep green band (Home, Health). */
type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'band' | 'band-ghost' | 'danger';

const surfaces: Record<Variant, string> = {
  primary: 'bg-primary active:bg-primary-pressed',
  secondary: 'bg-primary-soft active:opacity-90',
  outline: 'border-[1.5px] border-outline bg-surface active:bg-surface-2',
  ghost: 'bg-transparent active:bg-surface-2',
  band: 'bg-band-ink active:opacity-90',
  'band-ghost': 'border-[1.5px] border-band-ink/60 bg-transparent active:bg-band-ink/10',
  danger: 'border-[1.5px] border-danger bg-surface active:bg-danger-soft',
};

/** Pointer hover on the web: the same change as pressing, lighter. Not shown while inactive. */
const hovers: Record<Variant, string> = {
  primary: 'hover:bg-primary-pressed',
  secondary: 'hover:opacity-90',
  outline: 'hover:bg-surface-2',
  ghost: 'hover:bg-surface-2',
  band: 'hover:opacity-95',
  'band-ghost': 'hover:bg-band-ink/10',
  danger: 'hover:bg-danger-soft',
};

const labelTone: Record<Variant, Tone> = {
  primary: 'on-primary',
  secondary: 'on-primary-soft',
  outline: 'ink',
  ghost: 'primary',
  band: 'band',
  'band-ghost': 'band-ink',
  danger: 'danger',
};

const labelColor: Record<Variant, ColorToken> = {
  primary: 'on-primary',
  secondary: 'on-primary-soft',
  outline: 'ink',
  ghost: 'primary-text',
  band: 'band',
  'band-ghost': 'band-ink',
  danger: 'danger',
};

type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'md' | 'lg';
  icon?: IconName;
  /** Shows a spinner, keeps the label, and blocks repeat taps. */
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
  testID?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const { colors } = useTheme();
  const inactive = disabled || loading;
  const contentColor = colors[labelColor[variant]];

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      aria-disabled={inactive} aria-busy={loading}
      disabled={inactive}
      onPress={onPress}
      containerStyle={{ alignSelf: fullWidth ? 'stretch' : 'flex-start' }}
      className={cn(
        'flex-row items-center justify-center gap-2 rounded-md px-6',
        size === 'lg' ? 'h-14' : 'h-12',
        surfaces[variant],
        !inactive && hovers[variant],
        disabled && 'opacity-50',
      )}
      style={{ borderCurve: 'continuous' }}
    >
      {loading ? (
        <ActivityIndicator size="small" color={contentColor} aria-hidden />
      ) : icon ? (
        <PoppingIcon name={icon} color={contentColor} />
      ) : null}
      <View className="shrink">
        <Text variant="label" tone={labelTone[variant]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}

/**
 * The button's icon. When it changes (Follow becomes Following, Play becomes Pause), the new one
 * pops in on the press spring, so the switch is felt as well as seen. Not on first render, and
 * not under Reduced Motion.
 */
function PoppingIcon({ name, color }: { name: IconName; color: string }) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const previous = useRef(name);
  useEffect(() => {
    if (previous.current === name) return;
    previous.current = name;
    if (reduceMotion) return;
    scale.set(0.55);
    scale.set(withSpring(1, motion.press));
  }, [name, reduceMotion, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={style}>
      <Icon name={name} size={20} color={color} weight="bold" />
    </Animated.View>
  );
}
