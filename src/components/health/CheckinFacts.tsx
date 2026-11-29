import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { cn } from '@/lib/cn';
import { MEASURES, type Checkin } from '@/lib/health';
import { useTheme } from '@/theme/ThemeProvider';

import { GLYPHS, levelWord } from './scales';

/** A day's three answers side by side: glyph, what was asked, the answer. */
export function CheckinFacts({ checkin, onBand = false }: { checkin: Checkin; onBand?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View className="flex-row gap-3">
      {MEASURES.map((measure) => {
        const word = levelWord(t, measure, checkin[measure]);
        const label = t(`health.measure.${measure}`);
        return (
          <View
            key={measure}
            className={cn('flex-1 gap-1 rounded-md p-3', onBand ? 'bg-band-ink/10' : 'bg-surface-2')}
            style={{ borderCurve: 'continuous' }}
            accessible
            accessibilityLabel={t('common.labelValue', { label, value: word })}
          >
            <Icon name={GLYPHS[measure][checkin[measure]]} size={20} color={onBand ? colors['band-ink'] : colors['ink-2']} />
            <Text variant="micro" tone={onBand ? 'band-ink-2' : 'ink-2'}>
              {label}
            </Text>
            <Text variant="label" tone={onBand ? 'band-ink' : 'ink'}>
              {word}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
