import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/Text';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  /** Element at the end of the title row, such as the account avatar. */
  trailing?: ReactNode;
};

/** Large, start-aligned page title for top-level screens. */
export function ScreenHeader({ title, subtitle, trailing }: ScreenHeaderProps) {
  return (
    <View className="flex-row items-start gap-4 pb-2 pt-6">
      <View className="flex-1 gap-1.5">
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="body" tone="ink-2">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}
