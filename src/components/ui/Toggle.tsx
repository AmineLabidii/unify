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
  // react-native-web colours the "on" thumb through its own prop.
  const web = Platform.OS === 'web' ? ({ activeThumbColor: colors.surface } as object) : null;
  return (
    <Switch
      accessibilityLabel={label}
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      trackColor={{ true: colors.primary, false: colors.outline }}
      thumbColor={colors.surface}
      ios_backgroundColor={colors.outline}
      {...web}
    />
  );
}
