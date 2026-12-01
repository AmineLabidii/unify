import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaHeader } from '@/components/area/AreaHeader';
import { PostRow } from '@/components/posts/PostRow';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Section } from '@/components/ui/Section';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { useModerationFeed } from '@/lib/announcements';
import { useProfile } from '@/lib/profile';

/**
 * The administration's news: post, then keep an eye on what went out (hidden posts show their
 * reason). The owner moderates both streams elsewhere (decision 36).
 */
export default function AdminNews() {
  const { t } = useTranslation();
  const router = useRouter();
  const profile = useProfile();
  const feed = useModerationFeed('admin');

  return (
    <Screen width="reading" onRefresh={() => feed.refetch()}>
      <AreaHeader
        title={t('admin.news.title')}
        subtitle={t('admin.news.subtitle', { university: profile.data?.university.name ?? '' })}
        settingsHref="/admin/settings"
      />
      <View className="mt-4">
        <Button label={t('posts.newNews')} icon="plus" size="lg" fullWidth onPress={() => router.push('/admin/news/compose')} />
      </View>
      <Section title={t('admin.news.administration')}>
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
                onPress={() => router.push({ pathname: '/admin/news/[id]', params: { id: post.id } })}
              />
            ))}
          </Surface>
        )}
      </Section>
    </Screen>
  );
}
