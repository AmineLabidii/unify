import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

type AvatarProps = {
  name: string | null | undefined;
  size?: 40 | 48;
  onPress?: () => void;
  /** Required when tappable, e.g. "Account and settings". */
  accessibilityLabel?: string;
};

/** Initials on a warm tile. Tappable avatars open account settings. */
export function Avatar({ name, size = 40, onPress, accessibilityLabel }: AvatarProps) {
  const initials = initialsOf(name);
  const face = (
    <View
      className={cn(
        'items-center justify-center rounded-full bg-accent-soft',
        size === 48 ? 'h-12 w-12' : 'h-10 w-10',
      )}
    >
      <Text variant="label" tone="on-accent-soft" maxFontSizeMultiplier={1.2}>
        {initials || '·'}
      </Text>
    </View>
  );
  if (!onPress) return face;
  return (
    <PressableScale
      accessibilityRole="button"
      // The visible initials stay in the name so voice control can find the button (WCAG 2.5.3).
      accessibilityLabel={accessibilityLabel && initials ? `${accessibilityLabel}, ${initials}` : accessibilityLabel}
      onPress={onPress}
      hitSlop={6}
      className="rounded-full"
    >
      {face}
    </PressableScale>
  );
}
