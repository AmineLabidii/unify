import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { Logo } from '@/components/brand/Logo';
import { Icon, type IconName } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import { elevation, fonts, motion } from '@/theme/tokens';

export type TabMeta = {
  icon: IconName;
  /** Full name, used on the rail and by screen readers. */
  label: string;
  /** Shorter name for the narrow bottom bar, when the full one won't fit. */
  shortLabel?: string;
};

type AppTabBarProps = BottomTabBarProps & {
  mode: 'bottom' | 'rail';
  meta: Record<string, TabMeta>;
  /** Rail only: the account button pinned to the bottom. */
  footer?: ReactNode;
};

/**
 * One tab bar, two shapes: a bottom bar on phones and a side rail on wide screens.
 * Only routes listed in `meta` get a tab; nested and hidden routes are skipped.
 */
export function AppTabBar({ state, emitter, navigateToTab, insets, mode, meta, footer }: AppTabBarProps) {
  const { t } = useTranslation();
  const { scheme } = useTheme();
  const routes = state.routes.filter((route) => meta[route.name]);

  const items = routes.map((route) => {
    const focused = state.routes[state.index]?.key === route.key;
    const info = meta[route.name] as TabMeta;
    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) {
        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
        navigateToTab(route.key);
      }
    };
    const onLongPress = () => {
      emitter.emit({ type: 'tabLongPress', target: route.key });
    };
    const props = { focused, info, onPress, onLongPress };
    return mode === 'rail' ? (
      <RailItem key={route.key} {...props} />
    ) : (
      <BottomItem key={route.key} {...props} />
    );
  });

  if (mode === 'rail') {
    return (
      <View
        className="bg-tint"
        style={{
          width: 256,
          paddingTop: insets.top + 28,
          paddingBottom: insets.bottom + 20,
          paddingHorizontal: 16,
        }}
      >
        <View className="mb-10 ps-3">
          <Logo size={28} />
        </View>
        <View accessibilityRole="tablist" accessibilityLabel={t('tabs.navigation')} className="gap-1.5">
          {items}
        </View>
        <View className="flex-1" />
        {footer}
      </View>
    );
  }

  return (
    <View
      className={cn('bg-surface', scheme === 'dark' && 'border-t border-line')}
      style={{
        paddingBottom: Math.max(insets.bottom, 6),
        boxShadow: scheme === 'dark' ? undefined : '0px -1px 0px rgba(43, 36, 24, 0.06), 0px -8px 24px rgba(43, 36, 24, 0.05)',
      }}
    >
      <View
        accessibilityRole="tablist"
        accessibilityLabel={t('tabs.navigation')}
        className="flex-row px-1"
      >
        {items}
      </View>
    </View>
  );
}

type ItemProps = {
  focused: boolean;
  info: TabMeta;
  onPress: () => void;
  onLongPress: () => void;
};

function useIndicator(focused: boolean) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    const target = focused ? 1 : 0;
    progress.set(reduceMotion ? target : withSpring(target, motion.indicator));
  }, [focused, reduceMotion, progress]);
  return useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scaleX: 0.6 + 0.4 * progress.get() }],
  }));
}

function BottomItem({ focused, info, onPress, onLongPress }: ItemProps) {
  const { colors } = useTheme();
  const pill = useIndicator(focused);
  return (
    <Pressable
      accessibilityRole="tab"
      // The visible word first (voice control, WCAG 2.5.3), then the full name if it differs.
      accessibilityLabel={info.shortLabel && info.shortLabel !== info.label ? `${info.shortLabel}, ${info.label}` : info.label}
      aria-selected={focused}
      onPress={onPress}
      onLongPress={onLongPress}
      className="flex-1 items-center justify-center gap-1 pb-1.5 pt-2.5"
      style={{ minHeight: 60 }}
    >
      <View className="h-8 w-16 items-center justify-center">
        <Animated.View
          style={[StyleSheet.absoluteFill, { borderRadius: 999, backgroundColor: colors['primary-soft'] }, pill]}
        />
        <Icon
          name={info.icon}
          size={22}
          weight={focused ? 'fill' : 'regular'}
          color={focused ? colors['on-primary-soft'] : colors['ink-3']}
        />
      </View>
      <Text
        variant="micro"
        tone={focused ? 'ink' : 'ink-3'}
        numberOfLines={1}
        style={focused ? { fontFamily: fonts.semibold } : undefined}
      >
        {info.shortLabel ?? info.label}
      </Text>
    </Pressable>
  );
}

function RailItem({ focused, info, onPress, onLongPress }: ItemProps) {
  const { colors, scheme } = useTheme();
  return (
    <PressableScale
      accessibilityRole="tab"
      accessibilityLabel={info.label}
      aria-selected={focused}
      onPress={onPress}
      onLongPress={onLongPress}
      scaleTo={0.98}
      className={cn(
        'h-12 flex-row items-center gap-3 rounded-md px-3',
        focused ? 'bg-surface' : 'hover:bg-surface/60 active:bg-surface/80',
      )}
      style={[{ borderCurve: 'continuous' }, focused ? { boxShadow: elevation('raised', scheme) } : null]}
    >
      <Icon
        name={info.icon}
        size={22}
        weight={focused ? 'fill' : 'regular'}
        color={focused ? colors['primary-text'] : colors['ink-2']}
      />
      <Text
        variant="label"
        tone={focused ? 'ink' : 'ink-2'}
        numberOfLines={1}
        style={focused ? { fontFamily: fonts.semibold } : undefined}
      >
        {info.label}
      </Text>
    </PressableScale>
  );
}
