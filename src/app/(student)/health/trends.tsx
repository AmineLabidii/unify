import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { MonthMosaic, MoodLegend } from '@/components/health/MonthMosaic';
import { GLYPHS, levelWord, MEASURE_ICON } from '@/components/health/scales';
import { TrendChart } from '@/components/health/TrendChart';
import { Screen } from '@/components/layout/Screen';
import { useLayout } from '@/components/layout/useLayout';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Segmented } from '@/components/ui/Segmented';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { addDays, addMonths, daysBetween, endOfMonth, fromDay, startOfMonth, startOfWeek, today as todayDay } from '@/lib/days';
import { MEASURES, useCheckins, type Checkin, type Level, type Measure } from '@/lib/health';
import { useTheme } from '@/theme/ThemeProvider';

type Range = 'week' | 'month';

/**
 * The student's own trends, shown to nobody else. The period control sits above everything it
 * scopes. The mosaic shows mood day by day; three small charts show mood, sleep and stress,
 * where higher always means an easier day. A list view gives every value without the charts.
 */
export default function Trends() {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const { wide } = useLayout();
  const day = todayDay();
  const [range, setRange] = useState<Range>('week');
  const [anchor, setAnchor] = useState(day);
  const [selected, setSelected] = useState<string | null>(null);
  const [asList, setAsList] = useState(false);

  const from = range === 'week' ? startOfWeek(anchor) : startOfMonth(anchor);
  const to = range === 'week' ? addDays(from, 6) : endOfMonth(anchor);
  const days = daysBetween(from, to);
  const checkins = useCheckins(from, to);
  const byDay = new Map((checkins.data ?? []).map((c) => [c.day, c]));
  const list = checkins.data ?? [];
  const isCurrent = day >= from && day <= to;
  const canGoForward = to < day;

  const move = (direction: -1 | 1) => {
    setSelected(null);
    setAnchor(range === 'week' ? addDays(from, 7 * direction) : addMonths(from, direction));
  };
  const switchRange = (next: Range) => {
    setRange(next);
    setSelected(null);
    setAnchor(day);
  };

  const periodLabel =
    range === 'week'
      ? isCurrent
        ? t('health.trends.thisWeek')
        : `${new Intl.DateTimeFormat(localeTag, { day: 'numeric', month: 'short' }).format(fromDay(from))} – ${new Intl.DateTimeFormat(localeTag, { day: 'numeric', month: 'short' }).format(fromDay(to))}`
      : new Intl.DateTimeFormat(localeTag, { month: 'long', year: 'numeric' }).format(fromDay(from));

  const narrow = new Intl.DateTimeFormat(localeTag, { weekday: 'narrow' });
  const tick = (d: string, i: number) => {
    if (range === 'week') return narrow.format(fromDay(d));
    const date = fromDay(d).getDate();
    return date % 7 === 1 ? String(date) : null;
  };

  const good = list.filter((c) => c.mood >= 4).length;
  const hard = list.filter((c) => c.mood <= 2).length;
  const pastDays = days.filter((d) => d <= day).length;

  const segmented = (
    <Segmented<Range>
      label={t('health.trends.range')}
      value={range}
      onChange={switchRange}
      options={[
        { value: 'week', label: t('health.trends.week') },
        { value: 'month', label: t('health.trends.month') },
      ]}
    />
  );
  const period = (
    <View className="flex-row items-center justify-between gap-3">
      <StepButton
        icon="previous"
        label={range === 'week' ? t('health.trends.previousWeek') : t('health.trends.previousMonth')}
        onPress={() => move(-1)}
      />
      <Text variant="subheading" accessibilityRole="header" accessibilityLiveRegion="polite" className="flex-1 text-center">
        {periodLabel}
      </Text>
      <StepButton
        icon="forward"
        label={range === 'week' ? t('health.trends.nextWeek') : t('health.trends.nextMonth')}
        onPress={() => move(1)}
        disabled={!canGoForward}
      />
    </View>
  );
  // One row of controls above everything it scopes; on wide screens it stays compact.
  const controls = wide ? (
    <View className="flex-row items-center gap-8">
      <View className="w-72">{segmented}</View>
      <View className="w-96">{period}</View>
    </View>
  ) : (
    <View className="gap-4">
      {segmented}
      {period}
    </View>
  );

  const mosaic = (
    <Surface className="gap-4 p-4" style={{ opacity: checkins.isPlaceholderData ? 0.5 : 1 }}>
      <MonthMosaic days={days} checkins={byDay} today={day} selected={selected} onSelect={setSelected} />
      <MoodLegend />
    </Surface>
  );

  const stats = (
    <Surface className="flex-row">
      <Stat value={`${list.length}`} total={pastDays} label={t('health.trends.checkins')} divider />
      <Stat value={`${good}`} label={t('health.trends.goodDays')} hint={t('health.trends.goodHint')} divider />
      <Stat value={`${hard}`} label={t('health.trends.hardDays')} hint={t('health.trends.hardHint')} />
    </Surface>
  );

  const readout = <DayReadout day={selected} checkin={selected ? byDay.get(selected) : undefined} />;

  const charts = asList ? (
    <DayList checkins={list} />
  ) : (
    <View className="gap-3">
      {MEASURES.map((measure) => (
        <ChartCard key={measure} measure={measure}>
          <TrendChart
            measure={measure}
            days={days}
            values={new Map(list.map((c) => [c.day, c[measure]]))}
            selected={selected}
            onSelect={setSelected}
            tick={tick}
            dimmed={checkins.isPlaceholderData}
          />
        </ChartCard>
      ))}
      <Text variant="caption" tone="ink-2">
        {t('health.trends.higherEasier')}
      </Text>
    </View>
  );

  const toggle = (
    <Button
      label={asList ? t('health.trends.showCalendar') : t('health.trends.showList')}
      icon={asList ? 'chart' : 'list'}
      variant="ghost"
      onPress={() => setAsList(!asList)}
    />
  );

  return (
    <Screen width={wide ? 'content' : 'reading'} safeTop={false}>
      <View className="gap-5 pt-4">
        {controls}
        {checkins.isError ? <Notice tone="danger">{t('health.loadError')}</Notice> : null}
        {wide ? (
          <View className="flex-row gap-8">
            <View className="flex-1 gap-4">
              {mosaic}
              {stats}
              {readout}
            </View>
            <View className="flex-1 gap-3">
              {charts}
              {toggle}
            </View>
          </View>
        ) : (
          <>
            {mosaic}
            {stats}
            {readout}
            {list.length === 0 && !checkins.isPending ? (
              <Text variant="body" tone="ink-2">
                {t('health.trends.empty')}
              </Text>
            ) : null}
            {charts}
            {toggle}
          </>
        )}
      </View>
    </Screen>
  );
}

function StepButton({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: 'previous' | 'forward';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full bg-surface hover:bg-surface-2/60 active:bg-surface-2"
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      <Icon name={icon} size={20} color={colors.ink} />
    </Pressable>
  );
}

function Stat({ value, total, label, hint, divider = false }: { value: string; total?: number; label: string; hint?: string; divider?: boolean }) {
  const { t } = useTranslation();
  return (
    <View
      className={divider ? 'flex-1 gap-0.5 border-e border-line p-4' : 'flex-1 gap-0.5 p-4'}
      accessible
      accessibilityLabel={`${t('common.labelValue', { label, value: total !== undefined ? `${value} / ${total}` : value })}${hint ? `. ${hint}` : ''}`}
    >
      <View className="flex-row items-baseline gap-1">
        <Text variant="heading">{value}</Text>
        {total !== undefined ? (
          <Text variant="caption" tone="ink-2">
            / {total}
          </Text>
        ) : null}
      </View>
      <Text variant="caption" tone="ink-2">
        {label}
      </Text>
    </View>
  );
}

function ChartCard({ measure, children }: { measure: Measure; children: React.ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Surface className="gap-3 p-4">
      <View className="flex-row items-center gap-2">
        <Icon name={MEASURE_ICON[measure]} size={18} color={colors['ink-2']} />
        <Text variant="body-strong">{t(`health.measure.${measure}`)}</Text>
      </View>
      {children}
    </Surface>
  );
}

function DayReadout({ day, checkin }: { day: string | null; checkin: Checkin | undefined }) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const { colors } = useTheme();
  if (!day) {
    return (
      <Text variant="caption" tone="ink-2">
        {t('health.trends.pickDay')}
      </Text>
    );
  }
  const name = new Intl.DateTimeFormat(localeTag, { weekday: 'long', day: 'numeric', month: 'long' }).format(fromDay(day));
  return (
    <Surface className="gap-3 p-4" accessibilityLiveRegion="polite">
      <Text variant="body-strong">{name}</Text>
      {checkin ? (
        <View className="gap-2">
          {MEASURES.map((measure) => (
            <View key={measure} className="flex-row items-center gap-3">
              <Icon name={GLYPHS[measure][checkin[measure]]} size={20} color={colors['ink-2']} />
              <Text variant="body" tone="ink-2" className="w-20">
                {t(`health.measure.${measure}`)}
              </Text>
              <Text variant="body-strong" className="flex-1">
                {levelWord(t, measure, checkin[measure])}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text variant="body" tone="ink-2">
          {t('health.trends.noCheckin')}
        </Text>
      )}
    </Surface>
  );
}

/** The table-view twin of the charts: every check-in in this period, newest first. */
function DayList({ checkins }: { checkins: Checkin[] }) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  if (!checkins.length) {
    return (
      <Text variant="body" tone="ink-2">
        {t('health.trends.empty')}
      </Text>
    );
  }
  const format = new Intl.DateTimeFormat(localeTag, { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <Surface>
      {[...checkins].reverse().map((c, i, all) => (
        <View
          key={c.day}
          className={i < all.length - 1 ? 'gap-1 border-b border-line px-4 py-3' : 'gap-1 px-4 py-3'}
          accessible
          accessibilityLabel={`${format.format(fromDay(c.day))}. ${MEASURES.map((m) => t('common.labelValue', { label: t(`health.measure.${m}`), value: levelWord(t, m, c[m]) })).join(t('common.listSeparator'))}`}
        >
          <Text variant="body-strong">{format.format(fromDay(c.day))}</Text>
          <View className="flex-row flex-wrap gap-x-4">
            {MEASURES.map((m) => (
              <Text key={m} variant="caption" tone="ink-2">
                {t(`health.measure.${m}`)}: {levelWord(t, m, c[m] as Level)}
              </Text>
            ))}
          </View>
        </View>
      ))}
    </Surface>
  );
}
