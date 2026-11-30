import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { cn } from '@/lib/cn';
import { addMonths, daysBetween, endOfMonth, fromDay, startOfMonth, today as todayDay } from '@/lib/days';
import { useTheme } from '@/theme/ThemeProvider';

const TIMES = Array.from({ length: 29 }, (_, i) => {
  const minutes = 8 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

/** ISO timestamp for a local day and "HH:MM". */
export function toInstant(day: string, time: string): string {
  const date = fromDay(day);
  const [h, m] = time.split(':').map(Number) as [number, number];
  date.setHours(h, m, 0, 0);
  return date.toISOString();
}

/** Local day and "HH:MM" of an ISO timestamp. */
export function fromInstant(iso: string): { day: string; time: string } {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    day: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
}

type Value = { day: string; time: string } | null;

/**
 * A day and a time for a post, picked on a small month of tiles (today onwards) and a row of
 * half-hour chips. Optional dates start empty and can be removed again.
 */
export function DateTimeField({ label, value, onChange }: { label: string; value: Value; onChange: (value: Value) => void }) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const { colors } = useTheme();
  const today = todayDay();
  const [month, setMonth] = useState(startOfMonth(value?.day ?? today));
  const [open, setOpen] = useState(value !== null);

  if (!open) {
    return (
      <View className="gap-2">
        <Text variant="label">{label}</Text>
        <Button label={t('posts.pickDate')} icon="calendarPlus" variant="outline" onPress={() => setOpen(true)} />
      </View>
    );
  }

  const days = daysBetween(month, endOfMonth(month));
  const lead = (fromDay(month).getDay() + 6) % 7;
  const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...days];
  while (cells.length % 7) cells.push(null);
  const weekday = new Intl.DateTimeFormat(localeTag, { weekday: 'narrow' });
  const monday = fromDay(month);
  monday.setDate(monday.getDate() - lead);

  return (
    <View className="gap-3">
      <Text variant="label">{label}</Text>
      <View className="gap-2 rounded-lg border-[1.5px] border-line bg-surface p-3" style={{ borderCurve: 'continuous' }}>
        <View className="flex-row items-center justify-between">
          <RoundButton icon="previous" label={t('posts.previousMonth')} disabled={month <= startOfMonth(today)} onPress={() => setMonth(addMonths(month, -1))} />
          <Text variant="body-strong" accessibilityLiveRegion="polite">
            {new Intl.DateTimeFormat(localeTag, { month: 'long', year: 'numeric' }).format(fromDay(month))}
          </Text>
          <RoundButton icon="forward" label={t('posts.nextMonth')} onPress={() => setMonth(addMonths(month, 1))} />
        </View>
        <View className="flex-row" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: 7 }, (_, i) => {
            const d = new Date(monday);
            d.setDate(monday.getDate() + i);
            return (
              <View key={i} className="flex-1 items-center">
                <Text variant="micro" tone="ink-3">
                  {weekday.format(d)}
                </Text>
              </View>
            );
          })}
        </View>
        {Array.from({ length: cells.length / 7 }, (_, r) => (
          <View key={r} className="flex-row">
            {cells.slice(r * 7, r * 7 + 7).map((day, c) =>
              day ? (
                <Pressable
                  key={day}
                  disabled={day < today}
                  onPress={() => onChange({ day, time: value?.time ?? '18:00' })}
                  accessibilityRole="button"
                  aria-selected={value?.day === day} aria-disabled={day < today}
                  accessibilityLabel={new Intl.DateTimeFormat(localeTag, { weekday: 'long', day: 'numeric', month: 'long' }).format(fromDay(day))}
                  className="aspect-square flex-1 p-[2px]"
                >
                  <View
                    className={cn(
                      'flex-1 items-center justify-center rounded-[10px]',
                      value?.day === day ? 'bg-primary' : day === today ? 'border-[1.5px] border-primary' : null,
                    )}
                    style={{ borderCurve: 'continuous' }}
                  >
                    <Text
                      variant="caption"
                      style={{
                        color: value?.day === day ? colors['on-primary'] : day < today ? colors['ink-3'] : colors.ink,
                        opacity: day < today ? 0.45 : 1,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {fromDay(day).getDate()}
                    </Text>
                  </View>
                </Pressable>
              ) : (
                <View key={`b-${r}-${c}`} className="aspect-square flex-1" />
              ),
            )}
          </View>
        ))}
      </View>
      {value ? (
        <View className="gap-2">
          <Text variant="label">{t('posts.time')}</Text>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel={t('posts.time')}>
            {TIMES.map((time) => (
              <Pressable
                key={time}
                accessibilityRole="radio"
                aria-checked={value.time === time}
                accessibilityLabel={time}
                onPress={() => onChange({ day: value.day, time })}
                className={cn(
                  'min-h-11 items-center justify-center rounded-full border-[1.5px] px-3',
                  value.time === time ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:bg-surface-2/60 active:bg-surface-2',
                )}
              >
                <Text variant="label" tone={value.time === time ? 'on-primary-soft' : 'ink'} style={{ fontVariant: ['tabular-nums'] }}>
                  {time}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      <Button
        label={t('posts.clearDate')}
        variant="ghost"
        icon="close"
        onPress={() => {
          onChange(null);
          setOpen(false);
        }}
      />
    </View>
  );
}

function RoundButton({ icon, label, onPress, disabled = false }: { icon: 'previous' | 'forward'; label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full hover:bg-surface-2/60 active:bg-surface-2"
      style={{ opacity: disabled ? 0.35 : 1 }}
    >
      <Icon name={icon} size={20} color={colors.ink} />
    </Pressable>
  );
}
