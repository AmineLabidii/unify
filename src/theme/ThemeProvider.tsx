import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { vars } from 'nativewind';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Appearance, Platform, View, useColorScheme } from 'react-native';

import { storage } from '@/lib/storage';

import palette from './palette';
import { colors, type Palette, type SchemeName } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

type ThemeValue = {
  /** The scheme actually on screen. */
  scheme: SchemeName;
  /** What the person picked in Settings. */
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  /** Raw hex values for icons, shadows and charts. Prefer classes (bg-surface…) elsewhere. */
  colors: Palette;
};

const STORAGE_KEY = 'unify.theme';
const ThemeContext = createContext<ThemeValue | null>(null);

// CSS variables for both schemes, computed once. Every colour class reads these.
const schemeVars = {
  light: vars(palette.cssVariables('light')),
  dark: vars(palette.cssVariables('dark')),
};

function parsePreference(value: string | null): ThemePreference | null {
  return value === 'system' || value === 'light' || value === 'dark' ? value : null;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(
    () => parsePreference(storage.getSync(STORAGE_KEY)) ?? 'system',
  );
  const systemScheme = useColorScheme();
  const scheme: SchemeName =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  // Native: restore the saved preference (web read it synchronously above).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    storage.get(STORAGE_KEY).then((saved) => {
      const parsed = parsePreference(saved);
      if (parsed) setPreferenceState(parsed);
    });
  }, []);

  // Native: let system UI (keyboards, alerts, pickers) follow the chosen scheme too.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }, [preference]);

  // Keep the area behind the app the same colour as the app.
  useEffect(() => {
    const ground = colors[scheme].ground;
    if (Platform.OS === 'web') {
      if (typeof document === 'undefined') return;
      document.documentElement.style.colorScheme = scheme;
      document.body.style.backgroundColor = ground;
      let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'theme-color';
        document.head.appendChild(meta);
      }
      meta.content = ground;
    } else {
      SystemUI.setBackgroundColorAsync(ground).catch(() => undefined);
    }
  }, [scheme]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    storage.set(STORAGE_KEY, next);
  }, []);

  const value = useMemo<ThemeValue>(
    () => ({ scheme, preference, setPreference, colors: colors[scheme] }),
    [scheme, preference, setPreference],
  );

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, schemeVars[scheme]]}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>.');
  return value;
}

/**
 * Wrap content that renders outside the root view (a web portal, a native Modal) so it still
 * gets the colour variables.
 */
export function ThemeVars({ children }: { children: ReactNode }) {
  const { scheme } = useTheme();
  return <View style={[{ flex: 1 }, schemeVars[scheme]]}>{children}</View>;
}
