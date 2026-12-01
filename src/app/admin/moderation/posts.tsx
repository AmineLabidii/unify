import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PostRow } from '@/components/posts/PostRow';
import { Screen } from '@/components/layout/Screen';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Segmented } from '@/components/ui/Segmented';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useModerationFeed, type Stream } from '@/lib/announcements';

/** Both streams, hidden posts included, for the owner to hide or restore. */
export default function ModeratePosts() {
  const { t } = useTranslation();
  const router = useRouter();
  const [stream, setStream] = useState<Stream>('club');
  const feed = useModerationFeed(stream);

  return (
    <Screen width="reading" safeTop={false} onRefresh={() => feed.refetch()}>
      <View className="gap-5 pt-4">
        <Segmented<Stream>
          label={t('admin.news.streams')}
          value={stream}
          onChange={setStream}
          options={[
            { value: 'club', label: t('admin.news.clubs') },
            { value: 'admin', label: t('admin.news.administration'), shortLabel: t('roles.admin') },
          ]}
        />
        <Text variant="caption" tone="ink-2">
          {t('admin.news.moderationHint')}
        </Text>
        {feed.isPending ? (
          <SkeletonList />
        ) : feed.isError ? (
          <Notice tone="danger">{t('announcements.loadError')}</Notice>
        ) : feed.data.length === 0 ? (
          <EmptyState icon="announcements">{t('admin.news.empty')}</EmptyState>
        ) : (
          <Surface>
            {feed.data.map((post, i) => (
              <PostRow
                key={post.id}
                post={post}
                showStatus
                divider={i < feed.data.length - 1}
                onPress={() => router.push({ pathname: '/admin/moderation/post/[id]', params: { id: post.id } })}
              />
            ))}
          </Surface>
        )}
      </View>
    </Screen>
  );
}
