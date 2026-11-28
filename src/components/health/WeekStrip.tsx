import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { fromDay, weekDays } from '@/lib/days';
import type { Checkin } from '@/lib/health';
import { useTheme } from '@/theme/ThemeProvider';
import { motion } from '@/theme/tokens';

/** "#RRGGBB" at an alpha, for the translucent open tiles. */
function withAlpha(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

import { bandMoodSteps, levelWord } from './scales';

type WeekStripProps = {
  /** Today, as YYYY-MM-DD. The strip shows the week around it. */
  today: string;
  checkins?: Checkin[];
  title: string;
  caption?: string;
  /** A day whose tile settles into place with a soft spring (after checking in). */
  celebrate?: string | null;
  /** Actions under the tiles. */
  children?: ReactNode;
};

/**
 * The week as seven mosaic tiles on the deep green band. A day with a check-in becomes a
 * framed tile glazed in that day's mood colour; open days stay translucent; today is outlined
 * until it is filled.
 */
export function WeekStrip({ today, checkins, title, caption, celebrate = null, children }: WeekStripProps) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const days = weekDays(today);
  const byDay = new Map((checkins ?? []).map((c) => [c.day, c]));
  const weekday = new Intl.DateTimeFormat(localeTag, { weekday: 'narrow' });
  const longDay = new Intl.DateTimeFormat(localeTag, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <View className="gap-5 rounded-2xl bg-band p-5" style={{ borderCurve: 'continuous' }}>
      <View className="gap-1">
        <Text variant="subheading" tone="band-ink" accessibilityRole="header">
          {title}
        </Text>
        {caption ? (
          <Text variant="caption" tone="band-ink-2">
            {caption}
          </Text>
        ) : null}
      </View>
      <View className="flex-row gap-2" accessibilityRole="list">
        {days.map((day) => {
          const checkin = byDay.get(day);
          const date = fromDay(day);
          const name = longDay.format(date);
          const label = checkin
            ? t('health.week.day', { day: name, mood: levelWord(t, 'mood', checkin.mood) })
            : t('health.week.empty', { day: name });
          return (
            <View
              key={day}
              className="flex-1 items-center gap-2"
              role="listitem"
              accessible
              accessibilityLabel={day === today ? `${t('health.week.today')}, ${label}` : label}
            >
              <Text variant="micro" tone="band-ink-2" maxFontSizeMultiplier={1.2}>
                {weekday.format(date)}
              </Text>
              <BandTile
                date={date.getDate()}
                mood={checkin?.mood ?? null}
                isToday={day === today}
                future={day > today}
                celebrate={celebrate === day && Boolean(checkin)}
              />
            </View>
          );
        })}
      </View>
      {children}
    </View>
  );
}

function BandTile({
  date,
  mood,
  isToday,
  future,
  celebrate,
}: {
  date: number;
  mood: number | null;
  isToday: boolean;
  future: boolean;
  celebrate: boolean;
}) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const animate = celebrate && !reduceMotion;
  const scale = useSharedValue(animate ? 0.55 : 1);
  const lift = useSharedValue(animate ? -14 : 0);
  const opacity = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (!animate) return;
    // The tile drops into its place in the week and settles on a soft spring.
    opacity.set(withDelay(140, withTiming(1, { duration: 160 })));
    scale.set(withDelay(140, withSpring(1, motion.gentle)));
    lift.set(withDelay(140, withSpring(0, motion.gentle)));
  }, [animate, lift, opacity, scale]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: lift.get() }, { scale: scale.get() }],
  }));

  const filled = mood !== null;
  // NativeWind classes don't reach Animated.View, so the frame is styled with theme values.
  return (
    <View className="aspect-square w-full max-w-[52px]">
      <Animated.View
        style={[
          {
            flex: 1,
            borderRadius: 12,
            borderCurve: 'continuous',
            padding: filled ? 3 : 0,
            // Days still to come are an outline on the band, so their numbers keep full contrast.
            backgroundColor: filled ? colors['band-ink'] : future && !isToday ? 'transparent' : withAlpha(colors['band-ink'], isToday ? 0.15 : 0.1),
            borderWidth: filled ? 0 : isToday ? 2 : future ? 1.5 : 0,
            borderColor: isToday ? colors['band-ink'] : withAlpha(colors['band-ink'], 0.3),
          },
          style,
        ]}
      >
        <View
          className="flex-1 items-center justify-center"
          style={[{ borderRadius: 9, borderCurve: 'continuous' }, filled ? { backgroundColor: bandMoodSteps.fill[mood - 1] } : null]}
        >
          <Text
            variant="label"
            tone="band-ink"
            maxFontSizeMultiplier={1.2}
            style={filled ? { color: bandMoodSteps.ink[mood - 1] } : null}
          >
            {date}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}
