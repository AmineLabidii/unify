import type { TFunction } from 'i18next';

import type { IconName } from '@/components/ui/Icon';
import { tx } from '@/i18n/tx';
import type { Level, Measure } from '@/lib/health';
import palette from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * How each answer looks. Mood is weather (rain to sun), sleep is a battery (empty to full),
 * stress is wind (a feather to a whirlwind). Words always carry the meaning; the glyph helps
 * people recognise the answer at a glance. No faces, no emoji.
 */
export const GLYPHS: Record<Measure, Record<Level, IconName>> = {
  mood: { 1: 'cloudRain', 2: 'cloud', 3: 'cloudSun', 4: 'sunDim', 5: 'sun' },
  sleep: { 1: 'batteryEmpty', 2: 'batteryLow', 3: 'batteryMedium', 4: 'batteryHigh', 5: 'batteryFull' },
  stress: { 1: 'feather', 2: 'wind', 3: 'waves', 4: 'lightning', 5: 'tornado' },
};

export const MEASURE_ICON: Record<Measure, IconName> = { mood: 'cloudSun', sleep: 'moon', stress: 'wind' };

/** The word for an answer, e.g. levelWord(t, 'sleep', 4) → "Rested". */
export function levelWord(t: TFunction, measure: Measure, level: number): string {
  return tx(t, `health.scale.${measure}.${level}`);
}

export type MoodSteps = { fill: string[]; ink: string[] };

/** The mood scale for the current theme's surfaces (see palette.js → mood). */
export function useMoodSteps(): MoodSteps {
  const { scheme } = useTheme();
  return palette.mood[scheme];
}

/** Inside the band-ink frame on the green band the frame is the surface, so the light steps apply. */
export const bandMoodSteps: MoodSteps = palette.mood.light;
