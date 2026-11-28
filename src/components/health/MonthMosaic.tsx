import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { cn } from '@/lib/cn';
import { fromDay } from '@/lib/days';
import type { Checkin } from '@/lib/health';
import { useTheme } from '@/theme/ThemeProvider';

import { levelWord, useMoodSteps } from './scales';

type MonthMosaicProps = {
  /** The days to draw, in order: one week, or a whole month. */
  days: string[];
  checkins: Map<string, Checkin>;
  today: string;
  selected: string | null;
  onSelect: (day: string) => void;
};

/**
 * The mosaic calendar: each day you checked in is a tile glazed in that day's mood colour, so a
 * month reads at a glance. Days without a check-in are just their number. Weeks start on
 * Monday; the grid follows the reading direction.
 */
export function MonthMosaic({ days, checkins, today, selected, onSelect }: MonthMosaicProps) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const first = days[0];
  if (!first) return null;
  const lead = (fromDay(first).getDay() + 6) % 7;
  const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...days];
  while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const weekday = new Intl.DateTimeFormat(localeTag, { weekday: 'narrow' });
  const monday = fromDay(first);
  monday.setDate(monday.getDate() - lead);

  return (
    // Picking a day shows its answers below: one day at a time, so the days are a radio group.
    <View className="gap-1" accessibilityRole="radiogroup" accessibilityLabel={t('health.trends.daysGroup')}>
      <View className="flex-row" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {Array.from({ length: 7 }, (_, i) => {
          const d = new Date(monday);
          d.setDate(monday.getDate() + i);
          return (
            <View key={i} className="flex-1 items-center pb-1">
              <Text variant="micro" tone="ink-3" maxFontSizeMultiplier={1.2}>
                {weekday.format(d)}
              </Text>
            </View>
          );
        })}
      </View>
      {rows.map((row, r) => (
        <View key={r} className="flex-row">
          {row.map((day, c) =>
            day ? (
              <Cell
                key={day}
                day={day}
                checkin={checkins.get(day)}
                isToday={day === today}
                future={day > today}
                selected={day === selected}
                onPress={() => onSelect(day)}
              />
            ) : (
              <View key={`blank-${r}-${c}`} className="aspect-square flex-1" />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

function Cell({
  day,
  checkin,
  isToday,
  future,
  selected,
  onPress,
}: {
  day: string;
  checkin: Checkin | undefined;
  isToday: boolean;
  future: boolean;
  selected: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const { colors } = useTheme();
  const steps = useMoodSteps();
  const date = fromDay(day);
  const name = new Intl.DateTimeFormat(localeTag, { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
  const label = checkin
    ? t('health.week.day', { day: name, mood: levelWord(t, 'mood', checkin.mood) })
    : future
      ? t('health.trends.future', { day: name })
      : t('health.week.empty', { day: name });

  return (
    <Pressable
      disabled={future}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={isToday ? `${t('health.week.today')}, ${label}` : label}
      aria-checked={selected}
      aria-disabled={future}
      className="aspect-square flex-1 p-[3px]"
    >
      <View
        className={cn(
          'flex-1 items-center justify-center rounded-[10px]',
          selected ? 'border-2 border-ink' : isToday && !checkin ? 'border-2 border-primary' : null,
        )}
        style={[{ borderCurve: 'continuous' }, checkin ? { backgroundColor: steps.fill[checkin.mood - 1] } : null]}
      >
        <Text
          variant="caption"
          maxFontSizeMultiplier={1.2}
          style={{
            color: checkin ? steps.ink[checkin.mood - 1] : colors['ink-3'],
            opacity: future ? 0.5 : 1,
            fontVariant: ['tabular-nums'],
          }}
        >
          {date.getDate()}
        </Text>
      </View>
    </Pressable>
  );
}

/** The five mood colours with their words, from harder to easier. */
export function MoodLegend() {
  const { t } = useTranslation();
  const steps = useMoodSteps();
  return (
    <View className="flex-row flex-wrap gap-x-4 gap-y-2" accessibilityLabel={t('health.trends.legend')}>
      {[1, 2, 3, 4, 5].map((level) => (
        <View key={level} className="flex-row items-center gap-1.5">
          <View
            className="h-3.5 w-3.5 rounded-[4px]"
            style={{ backgroundColor: steps.fill[level - 1], borderCurve: 'continuous' }}
          />
          <Text variant="caption" tone="ink-2">
            {levelWord(t, 'mood', level)}
          </Text>
        </View>
      ))}
    </View>
  );
}
