import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { cn } from '@/lib/cn';
import type { Level, Measure } from '@/lib/health';
import { useTheme } from '@/theme/ThemeProvider';

import { GLYPHS, levelWord, useMoodSteps } from './scales';

type LevelOptionProps = {
  measure: Measure;
  level: Level;
  selected: boolean;
  onPress: () => void;
};

/**
 * One answer in the check-in: a tile with its glyph, the word, and a radio mark. Mood tiles
 * wear the mood colours, so the colours students later see in their trends are the ones they
 * picked. Sleep and stress tiles stay neutral.
 */
export function LevelOption({ measure, level, selected, onPress }: LevelOptionProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const steps = useMoodSteps();
  const word = levelWord(t, measure, level);
  const isMood = measure === 'mood';

  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityLabel={word}
      aria-checked={selected}
      onPress={onPress}
      className={cn(
        'min-h-16 flex-row items-center gap-4 rounded-lg border-[1.5px] px-3 py-2.5',
        selected ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:bg-surface-2/60 active:bg-surface-2',
      )}
      style={{ borderCurve: 'continuous' }}
    >
      <View
        className="h-11 w-11 items-center justify-center rounded-sm"
        style={{ borderCurve: 'continuous', backgroundColor: isMood ? steps.fill[level - 1] : colors['surface-2'] }}
      >
        <Icon
          name={GLYPHS[measure][level]}
          size={24}
          weight={selected ? 'fill' : 'regular'}
          color={isMood ? steps.ink[level - 1] : colors['ink-2']}
        />
      </View>
      <Text variant="body-strong" className="flex-1">
        {word}
      </Text>
      <View
        className={cn(
          'h-6 w-6 items-center justify-center rounded-full border-2',
          selected ? 'border-primary bg-primary' : 'border-outline',
        )}
      >
        {selected ? <Icon name="check" size={14} color={colors['on-primary']} weight="bold" /> : null}
      </View>
    </PressableScale>
  );
}
