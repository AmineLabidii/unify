import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FollowButton } from '@/components/posts/FollowButton';
import { PostDetail } from '@/components/posts/PostDetail';
import { Screen } from '@/components/layout/Screen';
import { Notice } from '@/components/ui/Notice';
import { SkeletonDetail } from '@/components/ui/Skeleton';
import { useClubs, usePost } from '@/lib/announcements';

export default function AnnouncementScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const post = usePost(id);
  const clubs = useClubs();
  const club = clubs.data?.find((c) => c.id === post.data?.clubId);

  return (
    <Screen width="reading" safeTop={false}>
      <View className="pt-4">
        {post.isPending ? (
          <SkeletonDetail />
        ) : !post.data ? (
          <Notice tone="info">{t('announcements.notFound')}</Notice>
        ) : (
          <PostDetail
            post={post.data}
            onClubPress={post.data.clubId ? () => router.push({ pathname: '/announcements/club/[id]', params: { id: post.data!.clubId! } }) : undefined}
          >
            {club ? <FollowButton club={club} /> : null}
          </PostDetail>
        )}
      </View>
    </Screen>
  );
}
