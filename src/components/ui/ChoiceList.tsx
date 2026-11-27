import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';

import { Icon } from './Icon';
import { Surface } from './Surface';
import { Text } from './Text';

type Choice = { value: string; label: string; detail?: string };

type ChoiceListProps = {
  /** Read by screen readers as the group's name. */
  label: string;
  choices: Choice[];
  value: string | null;
  onChange: (value: string) => void;
  error?: string | null;
};

/** A vertical radio list for longer option sets (universities, categories). */
export function ChoiceList({ label, choices, value, onChange, error }: ChoiceListProps) {
  const { colors } = useTheme();
  return (
    <View className="gap-2">
      <Text variant="label">{label}</Text>
      <Surface raised={false} className={cn('border-[1.5px]', error ? 'border-danger' : 'border-line')}>
        <View accessibilityRole="radiogroup" accessibilityLabel={label}>
          {choices.map((choice, index) => {
            const selected = choice.value === value;
            return (
              <Pressable
                key={choice.value}
                accessibilityRole="radio"
                accessibilityLabel={choice.detail ? `${choice.label}, ${choice.detail}` : choice.label}
                accessibilityState={{ checked: selected }}
                onPress={() => onChange(choice.value)}
                className={cn(
                  'min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-surface-2',
                  index < choices.length - 1 && 'border-b border-line',
                )}
              >
                <View
                  className={cn(
                    'h-6 w-6 items-center justify-center rounded-full border-2',
                    selected ? 'border-primary bg-primary' : 'border-outline',
                  )}
                >
                  {selected ? <Icon name="check" size={14} color={colors['on-primary']} weight="bold" /> : null}
                </View>
                <View className="flex-1">
                  <Text variant="body-strong">{choice.label}</Text>
                  {choice.detail ? (
                    <Text variant="caption" tone="ink-2">
                      {choice.detail}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </Surface>
      {error ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
