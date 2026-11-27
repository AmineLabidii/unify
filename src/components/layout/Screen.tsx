import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cn } from '@/lib/cn';

import { useLayout } from './useLayout';

const widths = {
  content: 'max-w-content',
  reading: 'max-w-reading',
  form: 'max-w-form',
} as const;

type ScreenProps = {
  children: ReactNode;
  /** Content column width. Pages stay readable on wide screens instead of stretching. */
  width?: keyof typeof widths;
  scroll?: boolean;
  /** Pad for the status bar. Off when a native header already does it. */
  safeTop?: boolean;
  /** Pad for the home indicator. On for screens without a tab bar. */
  safeBottom?: boolean;
  /** Lift content above the keyboard (forms). */
  keyboard?: boolean;
  className?: string;
};

/** The page frame: warm ground, safe areas, a centred content column, comfortable gutters. */
export function Screen({
  children,
  width = 'content',
  scroll = true,
  safeTop = true,
  safeBottom = false,
  keyboard = false,
  className,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { gutter } = useLayout();

  const column = (
    <View
      className={cn('w-full self-center', widths[width], className)}
      style={{ paddingHorizontal: gutter }}
    >
      {children}
    </View>
  );

  const body = scroll ? (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingBottom: (safeBottom ? insets.bottom : 0) + 48 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      {column}
    </ScrollView>
  ) : (
    <View className="flex-1" style={{ paddingBottom: safeBottom ? insets.bottom : 0 }}>
      {column}
    </View>
  );

  return (
    <View className="flex-1 bg-ground" style={{ paddingTop: safeTop ? insets.top : 0 }}>
      {keyboard ? (
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </View>
  );
}
