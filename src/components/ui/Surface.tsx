import { StyleSheet, View, type ViewProps } from 'react-native';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import { elevation } from '@/theme/tokens';

type SurfaceProps = ViewProps & {
  className?: string;
  /** Soft raised shadow. Turn off for surfaces sitting inside other surfaces. */
  raised?: boolean;
};

/** A white (or dark) panel with continuous corners and a soft, warm shadow. Never nest them. */
export function Surface({ className, raised = true, style, children, ...rest }: SurfaceProps) {
  const { scheme } = useTheme();
  return (
    <View
      {...rest}
      className={cn('rounded-xl bg-surface', className)}
      // One object, never an array: see scripts/check-styles.mjs.
      style={StyleSheet.flatten([
        { borderCurve: 'continuous' },
        raised ? { boxShadow: elevation('raised', scheme) } : null,
        style,
      ])}
    >
      {children}
    </View>
  );
}
