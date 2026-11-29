import { useTranslation } from 'react-i18next';
import type { AccessibilityActionEvent } from 'react-native';
import { Platform, Pressable, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Icon } from './Icon';
import { Text } from './Text';

type StepperProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** How the value reads, e.g. "7 days" or "Low". */
  format?: (value: number) => string;
  disabled?: boolean;
  /** How much one tap changes the value. */
  step?: number;
};

/** − value + on one line. Screen readers get an adjustable control with the formatted value. */
export function Stepper({ label, value, min, max, onChange, format = String, disabled = false, step = 1 }: StepperProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const text = format(value);
  const set = (next: number) => onChange(Math.min(max, Math.max(min, next)));
  const web = Platform.OS === 'web';

  return (
    <View className="min-h-12 flex-row items-center justify-between gap-3" style={{ opacity: disabled ? 0.45 : 1 }}>
      <Text variant="body" className="flex-1">
        {label}
      </Text>
      <View
        className="flex-row items-center gap-1"
        // Phones: one adjustable control (swipe up or down). The web has no adjustable role, so
        // there it's a labelled group of two buttons and a value that is announced when it changes.
        {...(web
          ? { role: 'group' as const, 'aria-label': label }
          : {
              accessible: true,
              accessibilityRole: 'adjustable' as const,
              accessibilityLabel: label,
              accessibilityValue: { min, max, now: value, text },
              'aria-disabled': disabled,
              accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
              onAccessibilityAction: (e: AccessibilityActionEvent) => {
                if (disabled) return;
                if (e.nativeEvent.actionName === 'increment') set(value + step);
                if (e.nativeEvent.actionName === 'decrement') set(value - step);
              },
            })}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.labelValue', { label: t('care.rule.decrease'), value: label })}
          disabled={disabled || value <= min}
          onPress={() => set(value - step)}
          className="h-11 w-11 items-center justify-center rounded-full bg-surface-2 active:opacity-80"
          style={{ opacity: value <= min ? 0.4 : 1 }}
        >
          <Icon name="minus" size={18} color={colors.ink} weight="bold" />
        </Pressable>
        <Text variant="label" className="min-w-[88px] text-center" style={{ fontVariant: ['tabular-nums'] }} aria-live={web ? 'polite' : undefined}>
          {text}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.labelValue', { label: t('care.rule.increase'), value: label })}
          disabled={disabled || value >= max}
          onPress={() => set(value + step)}
          className="h-11 w-11 items-center justify-center rounded-full bg-surface-2 active:opacity-80"
          style={{ opacity: value >= max ? 0.4 : 1 }}
        >
          <Icon name="plus" size={18} color={colors.ink} weight="bold" />
        </Pressable>
      </View>
    </View>
  );
}
