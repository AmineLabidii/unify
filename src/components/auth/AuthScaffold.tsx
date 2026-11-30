import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Logo } from '@/components/brand/Logo';
import { Mosaic } from '@/components/brand/Mosaic';
import { useLayout } from '@/components/layout/useLayout';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

type AuthScaffoldProps = {
  children: ReactNode;
  /** Phone only: show the green mosaic band above the content (the welcome screen). */
  hero?: boolean;
  /** Show a back button (forms reached from the welcome screen). */
  back?: boolean;
};

/**
 * Frame for welcome, sign-in, sign-up and verification.
 * Phone: content column, with the mosaic band on top for the welcome screen.
 * Wide screens: the band becomes a panel at the start side and the form sits beside it.
 */
export function AuthScaffold({ children, hero = false, back = false }: AuthScaffoldProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { rail, width, height, gutter } = useLayout();

  const backButton = back ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
      className="-ms-2 h-12 w-12 items-center justify-center rounded-full hover:bg-surface-2/60 active:bg-surface-2"
    >
      <Icon name="back" size={24} color={colors.ink} />
    </Pressable>
  ) : null;

  if (rail) {
    const panelWidth = Math.min(Math.round(width * 0.46), 640);
    const mosaicWidth = Math.min(panelWidth - 96, Math.round(height * 0.5), 420);
    return (
      <View className="flex-1 flex-row bg-ground" style={{ padding: 16 }}>
        <View
          className="justify-between rounded-2xl bg-band p-10"
          style={{ width: panelWidth, borderCurve: 'continuous' }}
        >
          <Logo tone="band-ink" mono={colors['band-ink']} />
          <View className="items-center">
            <Mosaic width={mosaicWidth} />
          </View>
          {/* Balances the logo so the mosaic sits in the optical centre. */}
          <View className="h-8" />
        </View>
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="w-full max-w-form self-center" style={{ paddingHorizontal: gutter }}>
            {backButton ? <View className="mb-6">{backButton}</View> : null}
            {children}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-ground">
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps="handled"
        >
          {hero ? (
            <View
              className="rounded-b-2xl bg-band px-5 pb-7"
              style={{ paddingTop: insets.top + 16, borderCurve: 'continuous' }}
            >
              <Logo tone="band-ink" mono={colors['band-ink']} size={26} />
              <View className="mt-6 items-center">
                <Mosaic width={Math.min(width - 72, 340)} compact />
              </View>
            </View>
          ) : (
            <View
              className="flex-row items-center justify-between"
              style={{ paddingTop: insets.top + 4, paddingHorizontal: gutter }}
            >
              {backButton ?? <View className="h-12" />}
              <Logo size={22} />
              <View className="h-12 w-12" />
            </View>
          )}
          <View className="w-full flex-1 self-center" style={{ paddingHorizontal: gutter }}>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
