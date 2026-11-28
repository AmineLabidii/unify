import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import type { Post } from '@/lib/announcements';
import { formatDate } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';

import { CategoryTag, FlagTag, formatWhen, LeadTile } from './PostBits';

/** One post in a list: its tile, tag, title, who posted it, when and where. */
export function PostRow({ post, onPress, divider = false, showStatus = false }: {
  post: Post;
  onPress: () => void;
  divider?: boolean;
  showStatus?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const who = post.stream === 'club' ? post.clubName ?? '' : t('announcements.administration');
  // Lists show the start only; the post page shows the full range.
  const when = formatWhen({ startsAt: post.startsAt, endsAt: null }, localeTag);
  const where = post.online ? t('announcements.online') : post.place;
  const tag = post.flag ? tx(t, `announcements.flags.${post.flag}`) : post.category ? tx(t, `announcements.categories.${post.category}`) : '';

  return (
    <PressableScale
      scaleTo={0.99}
      accessibilityRole="button"
      accessibilityLabel={[post.title, tag, who, when, where, showStatus && post.status === 'hidden' ? t('announcements.hidden') : null]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      className={divider ? 'flex-row gap-3 border-b border-line p-4 active:bg-surface-2' : 'flex-row gap-3 p-4 active:bg-surface-2'}
    >
      <LeadTile post={post} />
      <View className="flex-1 gap-1">
        <View className="flex-row flex-wrap items-center gap-2">
          {post.flag ? <FlagTag flag={post.flag} /> : null}
          {post.category ? <CategoryTag category={post.category} /> : null}
          {showStatus && post.status === 'hidden' ? <Tag label={t('posts.status.hidden')} tone="neutral" /> : null}
        </View>
        <Text variant="body-strong" numberOfLines={2}>
          {post.title}
        </Text>
        <Text variant="caption" tone="ink-2" numberOfLines={1}>
          {[who, when ?? formatDate(post.createdAt, localeTag)].filter(Boolean).join(', ')}
        </Text>
        {where ? (
          <View className="flex-row items-center gap-1.5">
            <Icon name={post.online ? 'globe' : 'pin'} size={14} color={colors['ink-3']} />
            <Text variant="caption" tone="ink-3" numberOfLines={1} className="flex-1">
              {where}
            </Text>
          </View>
        ) : null}
      </View>
    </PressableScale>
  );
}
