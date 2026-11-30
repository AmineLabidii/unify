import { useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { useLanguage } from '@/i18n/LanguageProvider';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import { type as typeScale } from '@/theme/tokens';

import { Icon } from './Icon';
import { Text } from './Text';

type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  hint?: string;
  error?: string | null;
  /** Adds a show/hide button for passwords. */
  passwordToggle?: boolean;
  ref?: Ref<TextInputInstance>;
};

/**
 * Labelled text input. The label is always visible (never placeholder-only), the hint sits
 * under the field, and errors replace the hint with a reason and a way forward.
 */
export function TextField({
  label,
  hint,
  error,
  passwordToggle = false,
  secureTextEntry,
  multiline,
  onFocus,
  onBlur,
  ref,
  ...rest
}: TextFieldProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { isRTL, language } = useLanguage();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  const ring = focused
    ? `0px 0px 0px 3px ${error ? colors.danger : colors.primary}33`
    : undefined;

  return (
    <View className="gap-2">
      <Text variant="label">{label}</Text>
      <View
        className={cn(
          multiline
            ? 'min-h-28 flex-row items-start rounded-md border-[1.5px] bg-surface'
            : 'h-14 flex-row items-center rounded-md border-[1.5px] bg-surface',
          error ? 'border-danger' : focused ? 'border-primary' : 'border-outline',
        )}
        style={{ borderCurve: 'continuous', boxShadow: ring }}
      >
        <TextInput
          ref={ref}
          {...rest}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          secureTextEntry={passwordToggle ? hidden : secureTextEntry}
          multiline={multiline}
          placeholderTextColor={colors['ink-3']}
          selectionColor={colors.primary}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          className={multiline ? 'flex-1 px-4 py-3 text-ink' : 'h-full flex-1 px-4 text-ink'}
          // One object, never an array: see scripts/check-styles.mjs.
          style={StyleSheet.flatten([
            typeScale.body,
            multiline ? { minHeight: 104, textAlignVertical: 'top' } : null,
            language === 'ar' && { letterSpacing: 0 },
            // minWidth 0: a web <input> otherwise refuses to shrink below about 20 characters, which
            // pushes the show-password button off a 320 px screen.
            { textAlign: isRTL ? 'right' : 'left', minWidth: 0 },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          ])}
        />
        {passwordToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? t('auth.showPassword') : t('auth.hidePassword')}
            onPress={() => setHidden((value) => !value)}
            className="me-1 h-12 w-12 items-center justify-center rounded-sm hover:bg-surface-2/60 active:bg-surface-2"
          >
            <Icon name={hidden ? 'eye' : 'eyeOff'} size={22} color={colors['ink-2']} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <View className="flex-row items-start gap-2" accessibilityLiveRegion="polite">
          <View className="pt-0.5">
            <Icon name="warning" size={16} color={colors.danger} weight="bold" />
          </View>
          <Text variant="caption" tone="danger" className="flex-1">
            {error}
          </Text>
        </View>
      ) : hint ? (
        <Text variant="caption" tone="ink-2">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
