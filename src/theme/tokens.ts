/**
 * Non-colour design tokens (spacing, radius, type, motion, elevation) plus typed access to
 * the palette for places that need raw values: icons, shadows, charts, the status bar.
 */
import palette from './palette';

export type SchemeName = 'light' | 'dark';
export type ColorToken = keyof typeof palette.light;
export type Palette = Record<ColorToken, string>;

export const colors: Record<SchemeName, Palette> = {
  light: palette.light as Palette,
  dark: palette.dark as Palette,
};

export const tileColors: Record<SchemeName, string[]> = palette.tiles;

/** 4-pt rhythm. Use these for gaps and padding computed in JS. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
} as const;

export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  full: 999,
} as const;

/** Fonts registered in src/theme/fonts.ts. */
export const fonts = {
  regular: 'Rubik_400Regular',
  medium: 'Rubik_500Medium',
  semibold: 'Rubik_600SemiBold',
  bold: 'Rubik_700Bold',
} as const;

/**
 * Type scale. Sizes are in density-independent units and follow the OS font-size setting
 * (allowFontScaling stays on). Tracking tightens slightly as size grows. Arabic always gets
 * zero tracking (see Text).
 */
export const type = {
  display: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  heading: { fontFamily: fonts.semibold, fontSize: 21, lineHeight: 28, letterSpacing: -0.2 },
  subheading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 24, letterSpacing: -0.1 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, letterSpacing: 0 },
  'body-strong': { fontFamily: fonts.medium, fontSize: 16, lineHeight: 24, letterSpacing: 0 },
  label: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20, letterSpacing: 0 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  micro: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
} as const;

export type TypeVariant = keyof typeof type;

/** Springs for Reanimated. Short and settled: friendly, never bouncy for its own sake. */
export const motion = {
  press: { damping: 22, stiffness: 420, mass: 0.6 },
  indicator: { damping: 20, stiffness: 260, mass: 0.8 },
  gentle: { damping: 18, stiffness: 160, mass: 1 },
  pressScale: 0.97,
} as const;

/** Soft, warm, offset shadows (React Native boxShadow works on iOS, Android and web). */
export function elevation(level: 'raised' | 'floating', scheme: SchemeName): string {
  if (scheme === 'dark') {
    return level === 'raised'
      ? '0px 1px 2px rgba(0, 0, 0, 0.35)'
      : '0px 2px 6px rgba(0, 0, 0, 0.4), 0px 12px 28px rgba(0, 0, 0, 0.35)';
  }
  return level === 'raised'
    ? '0px 1px 2px rgba(43, 36, 24, 0.06), 0px 3px 10px rgba(43, 36, 24, 0.06)'
    : '0px 2px 6px rgba(43, 36, 24, 0.08), 0px 14px 32px rgba(43, 36, 24, 0.10)';
}

/** Layout breakpoints (window width). */
export const breakpoints = {
  /** Side rail replaces the bottom tab bar. */
  rail: 840,
  /** Two-column layouts (Home). */
  wide: 1100,
} as const;
