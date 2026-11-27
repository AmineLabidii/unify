import { useWindowDimensions } from 'react-native';

import { breakpoints } from '@/theme/tokens';

/** Window-size classes shared by every screen. */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const rail = width >= breakpoints.rail;
  const wide = width >= breakpoints.wide;
  return {
    width,
    height,
    /** Side rail instead of the bottom tab bar. */
    rail,
    /** Room for two columns. */
    wide,
    /** Horizontal page padding. */
    gutter: wide ? 48 : rail ? 32 : width >= 600 ? 28 : 20,
  };
}
