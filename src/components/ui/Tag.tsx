import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { Text, type Tone } from './Text';

export type TagTone = 'leaf' | 'zhar' | 'sea' | 'honey' | 'pomegranate' | 'neutral';

const look: Record<TagTone, { bg: string; text: Tone }> = {
  leaf: { bg: 'bg-primary-soft', text: 'on-primary-soft' },
  zhar: { bg: 'bg-accent-soft', text: 'on-accent-soft' },
  sea: { bg: 'bg-sea-soft', text: 'sea' },
  honey: { bg: 'bg-honey-soft', text: 'honey' },
  pomegranate: { bg: 'bg-pomegranate-soft', text: 'pomegranate' },
  neutral: { bg: 'bg-surface-2', text: 'ink-2' },
};

/** A small label pill: kinds, statuses, flags. The word carries the meaning, the colour helps. */
export function Tag({ label, tone = 'neutral' }: { label: string; tone?: TagTone }) {
  const style = look[tone];
  return (
    <View className={cn('self-start rounded-full px-2.5 py-1', style.bg)}>
      <Text variant="micro" tone={style.text} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}
