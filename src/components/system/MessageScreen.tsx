import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

type MessageScreenProps = {
  icon: IconName;
  title: string;
  body: string;
  /** Buttons, stacked under the message. */
  actions?: ReactNode;
  children?: ReactNode;
};

/** A full-screen message: one icon tile, one title, a plain explanation, then what to do. */
export function MessageScreen({ icon, title, body, actions, children }: MessageScreenProps) {
  const { colors } = useTheme();
  return (
    <Screen width="form" safeBottom>
      <View className="gap-5 pt-16">
        <View
          className="h-14 w-14 items-center justify-center rounded-lg bg-accent-soft"
          style={{ borderCurve: 'continuous' }}
        >
          <Icon name={icon} size={28} color={colors['on-accent-soft']} weight="duotone" />
        </View>
        <View className="gap-2">
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          <Text variant="body" tone="ink-2">
            {body}
          </Text>
        </View>
        {children}
        {actions ? <View className="mt-2 gap-3">{actions}</View> : null}
      </View>
    </Screen>
  );
}
