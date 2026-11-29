import '../global.css';
import '@/lib/polyfills';
import '@/i18n';

import {
  DarkTheme,
  DefaultTheme,
  LocaleProvider,
  Stack,
  ThemeProvider as NavigationThemeProvider,
  type Theme,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { OfflineFrame } from '@/components/system/OfflineBanner';
import { PreviewFrame } from '@/components/system/PreviewBanner';
import { SetupScreen } from '@/components/system/SetupScreen';
import { LanguageProvider, useLanguage } from '@/i18n/LanguageProvider';
import { AuthProvider } from '@/lib/auth';
import { canStart, env } from '@/lib/env';
import { QueryProvider } from '@/lib/query';
import { useAppFonts } from '@/theme/fonts';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';
import { WebStyles } from '@/theme/WebStyles';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useAppFonts();

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsLoaded, fontError]);

  // Keep the native splash up until the type is ready, so nothing flashes in a fallback font.
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LanguageProvider>
          <DirectionRoot>
            <ThemeProvider>
              <WebStyles />
              {canStart ? <App /> : <SetupScreen />}
            </ThemeProvider>
          </DirectionRoot>
        </LanguageProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Tells react-native-web the reading direction. `<html dir>` already mirrors flexbox and
 * NativeWind's logical classes, but react-native-web turns `start`/`end` style props (inside its
 * Switch, for one) into left or right from its own context, and only a `dir` on a view sets that.
 * Without it the switch's thumb slips off its track in Arabic. Native layout comes from I18nManager.
 */
function DirectionRoot({ children }: { children: ReactNode }) {
  const { isRTL } = useLanguage();
  if (Platform.OS !== 'web') return children;
  const dir = { dir: isRTL ? 'rtl' : 'ltr' } as object;
  return (
    <View style={{ flex: 1 }} {...dir}>
      {children}
    </View>
  );
}

function App() {
  return (
    <AuthProvider>
      <QueryProvider>
        <Navigation>
          {env.previewRole ? (
            <PreviewFrame>
              <OfflineFrame>
                <Stack screenOptions={{ headerShown: false }} />
              </OfflineFrame>
            </PreviewFrame>
          ) : (
            <OfflineFrame>
              <Stack screenOptions={{ headerShown: false }} />
            </OfflineFrame>
          )}
        </Navigation>
      </QueryProvider>
    </AuthProvider>
  );
}

/** Gives React Navigation the app's colours, type and reading direction. */
function Navigation({ children }: { children: ReactNode }) {
  const { scheme, colors } = useTheme();
  const { isRTL } = useLanguage();

  const theme = useMemo<Theme>(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors['primary-text'],
        background: colors.ground,
        card: colors.ground,
        text: colors.ink,
        border: colors.line,
        notification: colors.accent,
      },
      fonts: {
        regular: { fontFamily: fonts.regular, fontWeight: '400' },
        medium: { fontFamily: fonts.medium, fontWeight: '500' },
        bold: { fontFamily: fonts.semibold, fontWeight: '600' },
        heavy: { fontFamily: fonts.bold, fontWeight: '700' },
      },
    };
  }, [scheme, colors]);

  return (
    <LocaleProvider direction={isRTL ? 'rtl' : 'ltr'}>
      <NavigationThemeProvider value={theme}>{children}</NavigationThemeProvider>
    </LocaleProvider>
  );
}
