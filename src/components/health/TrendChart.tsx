import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { Icon } from '@/components/ui/Icon';
import { useLanguage } from '@/i18n/LanguageProvider';
import { ease, type Level, type Measure } from '@/lib/health';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

import { GLYPHS } from './scales';

type TrendChartProps = {
  measure: Measure;
  /** Every day on the x axis, oldest first. */
  days: string[];
  /** The student's answers by day (raw values; stress is flipped so higher is always easier). */
  values: Map<string, Level>;
  selected: string | null;
  onSelect: (day: string) => void;
  /** Tick label for a day, or null for no tick. */
  tick: (day: string, index: number) => string | null;
  /** Fades the chart while a new period loads, instead of flashing a skeleton. */
  dimmed?: boolean;
};

const PLOT_HEIGHT = 112;
const GUTTER = 24; // the glyph column on the start side (matches start-6 / ps-6 below)
const PAD_Y = 8;
const TICKS = 20; // the row of day labels under the plot

/**
 * One measure over a week or a month, as a small line chart (one of three small multiples, so
 * no legend: the title names it). Higher always means an easier day; the glyphs on the start
 * side show the two ends. Days without a check-in break the line. Tap or hover a day to read
 * it; the mosaic and the list view give the same values without the chart.
 */
export function TrendChart({ measure, days, values, selected, onSelect, tick, dimmed = false }: TrendChartProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { isRTL } = useLanguage();
  const [width, setWidth] = useState(0);

  const plotWidth = Math.max(0, width - GUTTER);
  const step = days.length > 1 ? plotWidth / days.length : plotWidth;
  const xOf = (i: number) => {
    const x = GUTTER + step * (i + 0.5);
    return isRTL ? width - x : x;
  };
  const yOf = (easeValue: number) => PAD_Y + ((5 - easeValue) / 4) * (PLOT_HEIGHT - PAD_Y * 2);

  const points = days.map((day, i) => {
    const raw = values.get(day);
    return raw ? { day, i, x: xOf(i), y: yOf(ease(measure, raw)) } : null;
  });

  // One path per run of consecutive days, so a missed day leaves a gap instead of a false line.
  const runs: string[] = [];
  let current = '';
  for (const p of points) {
    if (!p) {
      if (current.includes('L')) runs.push(current);
      current = '';
      continue;
    }
    current += current ? ` L ${p.x} ${p.y}` : `M ${p.x} ${p.y}`;
  }
  if (current.includes('L')) runs.push(current);

  const selectedIndex = selected ? days.indexOf(selected) : -1;
  const easiest = measure === 'stress' ? 1 : 5;
  const hardest = measure === 'stress' ? 5 : 1;
  const count = points.filter(Boolean).length;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('health.trends.chartSummary', { measure: t(`health.measure.${measure}`), count })}
      style={{ opacity: dimmed ? 0.5 : 1 }}
    >
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: PLOT_HEIGHT + TICKS }}>
        {width > 0 ? (
          <Svg width={width} height={PLOT_HEIGHT + TICKS}>
            {[5, 3, 1].map((level) => (
              <Line
                key={level}
                x1={isRTL ? 0 : GUTTER}
                x2={isRTL ? width - GUTTER : width}
                y1={yOf(level)}
                y2={yOf(level)}
                stroke={colors.line}
                strokeWidth={1}
              />
            ))}
            {selectedIndex >= 0 ? (
              <Line
                x1={xOf(selectedIndex)}
                x2={xOf(selectedIndex)}
                y1={PAD_Y / 2}
                y2={PLOT_HEIGHT - PAD_Y / 2}
                stroke={colors['ink-3']}
                strokeWidth={1}
              />
            ) : null}
            {runs.map((d, i) => (
              <Path key={i} d={d} stroke={colors.primary} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {points.map((p) =>
              p ? (
                <Circle
                  key={p.day}
                  cx={p.x}
                  cy={p.y}
                  r={p.i === selectedIndex ? 6 : 4}
                  fill={colors.primary}
                  stroke={colors.surface}
                  strokeWidth={2}
                />
              ) : null,
            )}
            {/* Day labels are drawn in the SVG so they can overhang their narrow day column. */}
            {days.map((day, i) => {
              const label = tick(day, i);
              return label ? (
                <SvgText
                  key={day}
                  x={xOf(i)}
                  y={PLOT_HEIGHT + 14}
                  fontSize={12}
                  fontFamily={fonts.medium}
                  fill={colors['ink-3']}
                  textAnchor="middle"
                >
                  {label}
                </SvgText>
              ) : null;
            })}
          </Svg>
        ) : null}
        {/* The two ends of the scale, as the same glyphs the check-in uses. */}
        <View
          pointerEvents="none"
          className="absolute start-0 items-center justify-between"
          style={{ top: yOf(5) - 9, height: yOf(1) - yOf(5) + 18, width: GUTTER - 6 }}
        >
          <Icon name={GLYPHS[measure][easiest as Level]} size={16} color={colors['ink-3']} />
          <Icon name={GLYPHS[measure][hardest as Level]} size={16} color={colors['ink-3']} />
        </View>
        {/* Hit columns: anywhere above a day selects that day (the crosshair finds the x). */}
        <View
          className="absolute top-0 start-6 end-0 flex-row"
          style={{ height: PLOT_HEIGHT }}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {days.map((day) => (
            <Pressable
              key={day}
              className="flex-1"
              onPress={() => onSelect(day)}
              onHoverIn={() => onSelect(day)}
              tabIndex={-1}
            />
          ))}
        </View>
      </View>
    </View>
  );
}
