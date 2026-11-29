import { Platform, Switch } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

type ToggleProps = {
  /** Read by screen readers; usually the visible label next to it. */
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
};

/** The platform switch in the app's colours (green track when on, a light thumb everywhere). */
export function Toggle({ label, value, onChange, disabled = false }: ToggleProps) {
  const { colors } = useTheme();
  // Light in both themes (white, warm off-white in dark): the surface colour is near-black in
  // dark mode, and a dark thumb on the grey "off" track all but disappears.
  const thumb = colors['band-ink'];
  // react-native-web colours the "on" thumb through its own prop.
  const web = Platform.OS === 'web' ? ({ activeThumbColor: thumb } as object) : null;
  return (
    <Switch
      accessibilityLabel={label}
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      trackColor={{ true: colors.primary, false: colors.outline }}
      thumbColor={thumb}
      ios_backgroundColor={colors.outline}
      {...web}
    />
  );
}
