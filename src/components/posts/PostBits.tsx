import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { IconName } from '@/components/ui/Icon';
import { Icon } from '@/components/ui/Icon';
import { Tag, type TagTone } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import type { Category, Flag, Post } from '@/lib/announcements';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import type { ColorToken } from '@/theme/tokens';

/** The brief's flags, each with its own colour family. The word always carries the meaning. */
export const FLAG_LOOK: Record<Flag, { tone: TagTone; icon: IconName; color: ColorToken; soft: string }> = {
  important: { tone: 'pomegranate', icon: 'warning', color: 'pomegranate', soft: 'bg-pomegranate-soft' },
  opportunity: { tone: 'leaf', icon: 'sparkle', color: 'on-primary-soft', soft: 'bg-primary-soft' },
  deadline: { tone: 'honey', icon: 'hourglass', color: 'honey', soft: 'bg-honey-soft' },
  info: { tone: 'sea', icon: 'info', color: 'sea', soft: 'bg-sea-soft' },
};

export const CATEGORY_ICON: Record<Category, IconName> = {
  hackathon: 'code',
  competition: 'trophy',
  workshop: 'wrench',
  show: 'mask',
  talk: 'mic',
  other: 'calendar',
};

export function FlagTag({ flag }: { flag: Flag }) {
  const { t } = useTranslation();
  return <Tag label={tx(t, `announcements.flags.${flag}`)} tone={FLAG_LOOK[flag].tone} />;
}

export function CategoryTag({ category }: { category: Category }) {
  const { t } = useTranslation();
  return <Tag label={tx(t, `announcements.categories.${category}`)} tone="zhar" />;
}

/**
 * The leading tile of a post: a dated post shows its day like a calendar tile; an undated
 * administration post shows its flag's icon on the flag's soft colour.
 */
export function LeadTile({ post, size = 52 }: { post: Post; size?: number }) {
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  if (post.startsAt) {
    const date = new Date(post.startsAt);
    return (
      <View
        className={cn('items-center justify-center rounded-md', post.stream === 'club' ? 'bg-accent-soft' : FLAG_LOOK[post.flag ?? 'info'].soft)}
        style={{ width: size, height: size, borderCurve: 'continuous' }}
      >
        <Text variant="micro" tone={post.stream === 'club' ? 'on-accent-soft' : 'ink-2'} maxFontSizeMultiplier={1.2}>
          {new Intl.DateTimeFormat(localeTag, { month: 'short' }).format(date)}
        </Text>
        <Text variant="heading" tone={post.stream === 'club' ? 'on-accent-soft' : 'ink'} maxFontSizeMultiplier={1.2} style={{ lineHeight: 24 }}>
          {date.getDate()}
        </Text>
      </View>
    );
  }
  const look = FLAG_LOOK[post.flag ?? 'info'];
  return (
    <View className={cn('items-center justify-center rounded-md', look.soft)} style={{ width: size, height: size, borderCurve: 'continuous' }}>
      <Icon name={post.category ? CATEGORY_ICON[post.category] : look.icon} size={24} color={colors[look.color]} weight="duotone" />
    </View>
  );
}

/** "Tue 3 Dec, 16:00 to 18:00" in the reader's language. */
export function formatWhen(post: Pick<Post, 'startsAt' | 'endsAt'>, localeTag: string): string | null {
  if (!post.startsAt) return null;
  const start = new Date(post.startsAt);
  const day = new Intl.DateTimeFormat(localeTag, { weekday: 'short', day: 'numeric', month: 'short' }).format(start);
  const time = new Intl.DateTimeFormat(localeTag, { hour: '2-digit', minute: '2-digit' });
  if (!post.endsAt) return `${day}, ${time.format(start)}`;
  const end = new Date(post.endsAt);
  const sameDay = start.toDateString() === end.toDateString();
  return sameDay
    ? `${day}, ${time.format(start)}–${time.format(end)}`
    : `${day}, ${time.format(start)} – ${new Intl.DateTimeFormat(localeTag, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(end)}`;
}
