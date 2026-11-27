import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { cn } from '@/lib/cn';

/** Monday-first week containing `today` (the Tunisian and ISO convention). */
export function weekOf(today: Date): Date[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const offset = (start.getDay() + 6) % 7; // Monday = 0
  start.setDate(start.getDate() - offset);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    return day;
  });
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
}

type WeekStripProps = {
  today?: Date;
};

/**
 * The Home signature: this week as seven mosaic tiles on the deep green band. Each tile will
 * fill with the day's check-in once Health is live; until then every day is an open tile and
 * today is outlined.
 */
export function WeekStrip({ today = new Date() }: WeekStripProps) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const days = weekOf(today);
  const weekday = new Intl.DateTimeFormat(localeTag, { weekday: 'narrow' });
  const longDay = new Intl.DateTimeFormat(localeTag, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <View className="gap-5 rounded-2xl bg-band p-5" style={{ borderCurve: 'continuous' }}>
      <View className="gap-1">
        <Text variant="subheading" tone="band-ink" accessibilityRole="header">
          {t('home.week.title')}
        </Text>
        <Text variant="caption" tone="band-ink-2">
          {t('home.week.caption')}
        </Text>
      </View>
      <View className="flex-row gap-2" accessibilityRole="list">
        {days.map((day) => {
          const isToday = sameDay(day, today);
          const label = t('home.week.dayLabel', { day: longDay.format(day) });
          return (
            <View
              key={day.toISOString()}
              className="flex-1 items-center gap-2"
              accessible
              accessibilityLabel={isToday ? `${t('home.week.today')}, ${label}` : label}
            >
              <Text variant="micro" tone="band-ink-2" maxFontSizeMultiplier={1.2}>
                {weekday.format(day)}
              </Text>
              <View
                className={cn(
                  'aspect-square w-full max-w-[52px] items-center justify-center rounded-sm',
                  isToday ? 'border-2 border-band-ink bg-band-ink/15' : 'bg-band-ink/10',
                )}
                style={{ borderCurve: 'continuous' }}
              >
                <Text variant="label" tone="band-ink" maxFontSizeMultiplier={1.2}>
                  {day.getDate()}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
