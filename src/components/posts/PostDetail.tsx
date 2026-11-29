import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Text } from '@/components/ui/Text';
import { TextLink } from '@/components/ui/TextLink';
import { useLanguage } from '@/i18n/LanguageProvider';
import type { Post } from '@/lib/announcements';
import { formatDate } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';

import { CategoryTag, FlagTag, formatWhen } from './PostBits';

/** A whole post: tag, title, who posted it, when and where, the text and the link. */
export function PostDetail({ post, onClubPress, children }: { post: Post; onClubPress?: () => void; children?: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const when = formatWhen(post, localeTag);
  const where = post.online ? t('announcements.online') : post.place;

  return (
    <View className="gap-5">
      <View className="gap-3">
        <View className="flex-row flex-wrap gap-2">
          {post.flag ? <FlagTag flag={post.flag} /> : null}
          {post.category ? <CategoryTag category={post.category} /> : null}
        </View>
        <Text variant="title" accessibilityRole="header">
          {post.title}
        </Text>
        <View className="flex-row flex-wrap items-center gap-x-2">
          {post.stream === 'club' && post.clubName && onClubPress ? (
            <TextLink onPress={onClubPress}>{post.clubName}</TextLink>
          ) : (
            <Text variant="body-strong" tone="ink-2">
              {post.stream === 'club' ? post.clubName : t('announcements.administration')}
            </Text>
          )}
          <Text variant="caption" tone="ink-3">
            {t('announcements.posted', { date: formatDate(post.createdAt, localeTag) })}
          </Text>
        </View>
      </View>

      {post.status === 'hidden' ? (
        <Notice tone="warning">
          {post.hiddenReason ? t('announcements.hiddenReason', { reason: post.hiddenReason }) : t('announcements.hidden')}
        </Notice>
      ) : null}

      {when || where ? (
        <View className="gap-2 rounded-lg bg-surface p-4" style={{ borderCurve: 'continuous' }}>
          {when ? (
            <View className="flex-row items-center gap-3">
              <Icon name={post.stream === 'admin' ? 'hourglass' : 'clock'} size={20} color={colors['ink-2']} />
              <Text variant="body-strong" className="flex-1">
                {post.stream === 'admin' ? t('common.labelValue', { label: t('announcements.deadline'), value: when }) : when}
              </Text>
            </View>
          ) : null}
          {where ? (
            <View className="flex-row items-center gap-3">
              <Icon name={post.online ? 'globe' : 'pin'} size={20} color={colors['ink-2']} />
              <Text variant="body" className="flex-1">
                {where}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <Text variant="body">{post.body}</Text>

      {post.link ? (
        <Button
          label={t('announcements.signUp')}
          icon="external"
          variant="secondary"
          accessibilityHint={post.link}
          onPress={() => Linking.openURL(post.link!)}
        />
      ) : null}
      {children}
    </View>
  );
}
