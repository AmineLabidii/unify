import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import { elevation } from '@/theme/tokens';

/**
 * Loading placeholders in the shape of what's coming: grey rows where the list will be, so the
 * page doesn't jump when it arrives and the wait feels shorter than a lone spinner. They breathe
 * slowly (opacity, never movement); Reduced Motion keeps them still. Screen readers hear one
 * "Loading", not the shapes.
 */
function usePulse() {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(reduceMotion ? 0.75 : 1);
  useEffect(() => {
    if (reduceMotion) {
      opacity.set(0.75);
      return;
    }
    opacity.set(withRepeat(withTiming(0.5, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [reduceMotion, opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.get() }));
}

function Bar({ width, height = 12, className }: { width: `${number}%` | number; height?: number; className?: string }) {
  return <View className={cn('rounded-full bg-surface-2', className)} style={{ width, height }} />;
}

/** The screen-reader side: one "Loading" progress indicator, the shapes hidden from it. */
function Loading({ children, className }: { children: React.ReactNode; className?: string }) {
  const { t } = useTranslation();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      aria-busy
      className={className}
    >
      <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {children}
      </View>
    </View>
  );
}

/** Only the placeholder shapes breathe; the panel they sit on stays put. */
function Pulse({ children }: { children: React.ReactNode }) {
  const pulse = usePulse();
  return <Animated.View style={pulse}>{children}</Animated.View>;
}

/** A list on its way: rows with a 44 px tile and two lines, on one raised panel. */
export function SkeletonList({ rows = 4, className }: { rows?: number; className?: string }) {
  const { scheme } = useTheme();
  const widths: `${number}%`[] = ['72%', '58%', '80%', '64%', '50%', '76%'];
  return (
    <Loading className={cn('mt-4', className)}>
      <View
        className="overflow-hidden rounded-xl bg-surface"
        style={{ borderCurve: 'continuous', boxShadow: elevation('raised', scheme) }}
      >
        <Pulse>
          {Array.from({ length: rows }, (_, index) => (
            <View
              key={index}
              className={cn('flex-row items-center gap-3 px-4 py-4', index < rows - 1 && 'border-b border-line')}
            >
              <View className="h-11 w-11 rounded-sm bg-surface-2" style={{ borderCurve: 'continuous' }} />
              <View className="flex-1 gap-2.5">
                <Bar width={widths[index % widths.length] as `${number}%`} height={14} />
                <Bar width="38%" />
              </View>
            </View>
          ))}
        </Pulse>
      </View>
    </Loading>
  );
}

/** A single page on its way: a title, a line under it, and a few paragraph lines. */
export function SkeletonDetail({ className }: { className?: string }) {
  return (
    <Loading className={cn('mt-6 gap-3', className)}>
      <Pulse>
        <View className="gap-3">
          <Bar width="68%" height={24} />
          <Bar width="40%" />
          <View className="mt-4 gap-2.5">
            <Bar width="100%" />
            <Bar width="94%" />
            <Bar width="88%" />
            <Bar width="60%" />
          </View>
        </View>
      </Pulse>
    </Loading>
  );
}
