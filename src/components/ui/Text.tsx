import { Text as RNText, StyleSheet, type TextProps as RNTextProps } from 'react-native';

import { useLanguage } from '@/i18n/LanguageProvider';
import { cn } from '@/lib/cn';
import { type as typeScale, type TypeVariant } from '@/theme/tokens';

/** Text colours. Each maps to a palette token so both themes stay AA-compliant. */
const tones = {
  ink: 'text-ink',
  'ink-2': 'text-ink-2',
  'ink-3': 'text-ink-3',
  primary: 'text-primary-text',
  'on-primary': 'text-on-primary',
  'on-primary-soft': 'text-on-primary-soft',
  'on-accent-soft': 'text-on-accent-soft',
  band: 'text-band',
  'band-ink': 'text-band-ink',
  'band-ink-2': 'text-band-ink-2',
  danger: 'text-danger',
  honey: 'text-honey',
  sea: 'text-sea',
  pomegranate: 'text-pomegranate',
} as const;

export type Tone = keyof typeof tones;

export type TextProps = RNTextProps & {
  variant?: TypeVariant;
  tone?: Tone;
  className?: string;
};

/**
 * All app text goes through here: the type scale, the colour tones, and two script rules.
 * Arabic gets zero letter-spacing (tracking breaks joined letters) and a little more line
 * height. Text follows the OS font-size setting, capped so layouts stay intact.
 */
export function Text({
  variant = 'body',
  tone = 'ink',
  className,
  style,
  maxFontSizeMultiplier,
  ...rest
}: TextProps) {
  const { language } = useLanguage();
  const scale = typeScale[variant];
  const arabic = language === 'ar';
  const cap =
    maxFontSizeMultiplier ??
    (variant === 'micro' ? 1.3 : variant === 'display' || variant === 'title' ? 1.6 : 2);

  return (
    <RNText
      {...rest}
      maxFontSizeMultiplier={cap}
      className={cn(tones[tone], className)}
      // One object, never an array: see scripts/check-styles.mjs.
      style={StyleSheet.flatten([
        scale,
        arabic && { letterSpacing: 0, lineHeight: Math.round(scale.lineHeight * 1.15) },
        style,
      ])}
    />
  );
}
