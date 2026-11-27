import type { ReactNode } from 'react';
import { View } from 'react-native';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import type { ColorToken } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { Text, type Tone } from './Text';

type NoticeTone = 'info' | 'success' | 'warning' | 'danger';

const look: Record<NoticeTone, { bg: string; text: Tone; icon: IconName; color: ColorToken }> = {
  info: { bg: 'bg-sea-soft', text: 'sea', icon: 'info', color: 'sea' },
  success: { bg: 'bg-primary-soft', text: 'on-primary-soft', icon: 'checkCircle', color: 'on-primary-soft' },
  warning: { bg: 'bg-honey-soft', text: 'honey', icon: 'warning', color: 'honey' },
  danger: { bg: 'bg-danger-soft', text: 'danger', icon: 'warning', color: 'danger' },
};

type NoticeProps = {
  tone?: NoticeTone;
  title?: string;
  children: ReactNode;
  className?: string;
};

/** An inline message on a soft tinted field. The icon and words carry the meaning, not colour alone. */
export function Notice({ tone = 'info', title, children, className }: NoticeProps) {
  const { colors } = useTheme();
  const style = look[tone];
  return (
    <View
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}
      className={cn('flex-row items-start gap-3 rounded-md p-4', style.bg, className)}
      style={{ borderCurve: 'continuous' }}
    >
      <View className="pt-0.5">
        <Icon name={style.icon} size={20} color={colors[style.color]} weight="bold" />
      </View>
      <View className="flex-1 gap-1">
        {title ? (
          <Text variant="body-strong" tone={style.text}>
            {title}
          </Text>
        ) : null}
        {typeof children === 'string' ? (
          <Text variant="body" tone={style.text}>
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}
