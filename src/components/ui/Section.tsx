import type { ReactNode } from 'react';
import { View } from 'react-native';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type SectionProps = {
  title: string;
  /** Optional element at the end of the title row (a "See all" link, a count). */
  action?: ReactNode;
  children: ReactNode;
  /** First section in a column: no space above. */
  first?: boolean;
  className?: string;
};

/** A titled group of content. More space above the title than below it. */
export function Section({ title, action, children, first = false, className }: SectionProps) {
  return (
    <View className={cn(first ? 'gap-3' : 'mt-8 gap-3', className)}>
      <View className="flex-row items-center justify-between gap-3">
        <Text variant="subheading" accessibilityRole="header" className="flex-1">
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}

/** The quiet line shown when a section has nothing yet. Text, not a card. */
export function EmptyLine({ children, icon }: { children: string; icon?: IconName }) {
  const { colors } = useTheme();
  if (!icon) {
    return (
      <Text variant="body" tone="ink-2">
        {children}
      </Text>
    );
  }
  return (
    <View className="flex-row items-start gap-3">
      <View className="pt-0.5">
        <Icon name={icon} size={20} color={colors['ink-3']} />
      </View>
      <Text variant="body" tone="ink-2" className="flex-1">
        {children}
      </Text>
    </View>
  );
}
