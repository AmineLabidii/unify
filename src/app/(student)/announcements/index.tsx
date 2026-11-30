import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PostRow } from '@/components/posts/PostRow';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Segmented } from '@/components/ui/Segmented';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { useFeed, type FeedKind } from '@/lib/announcements';

/**
 * Announcements: the administration's news (flagged Important, Opportunity, Deadline, Info),
 * club events, and "Following" for the clubs you follow.
 */
export default function Announcements() {
  const { t } = useTranslation();
  const router = useRouter();
  const [kind, setKind] = useState<FeedKind>('admin');
  const feed = useFeed(kind);

  const empty =
    kind === 'admin' ? t('announcements.emptyAdministration') : kind === 'club' ? t('announcements.emptyClubs') : t('announcements.emptyFollowing');

  return (
    <Screen width="reading" onRefresh={() => feed.refetch()}>
      <ScreenHeader title={t('announcements.title')} subtitle={t('announcements.subtitle')} />
      <View className="mt-4 gap-5">
        <Segmented<FeedKind>
          label={t('announcements.streams.label')}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'admin', label: t('announcements.streams.administration'), shortLabel: t('announcements.streams.administrationShort') },
            { value: 'club', label: t('announcements.streams.clubs') },
            { value: 'following', label: t('announcements.streams.following') },
          ]}
        />
        {feed.isPending ? (
          <SkeletonList />
        ) : feed.isError ? (
          <Notice tone="danger">{t('announcements.loadError')}</Notice>
        ) : feed.data.length === 0 ? (
          <EmptyState icon={kind === 'admin' ? 'announcements' : 'users'}>{empty}</EmptyState>
        ) : (
          <Surface>
            {feed.data.map((post, i) => (
              <PostRow
                key={post.id}
                post={post}
                divider={i < feed.data.length - 1}
                onPress={() => router.push({ pathname: '/announcements/[id]', params: { id: post.id } })}
              />
            ))}
          </Surface>
        )}
        {kind !== 'admin' ? (
          <Button label={t('announcements.browseClubs')} icon="users" variant="ghost" onPress={() => router.push('/announcements/clubs')} />
        ) : null}
      </View>
    </Screen>
  );
}
