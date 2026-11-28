import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaHeader } from '@/components/area/AreaHeader';
import { PostRow } from '@/components/posts/PostRow';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { EmptyLine } from '@/components/ui/Section';
import { Segmented } from '@/components/ui/Segmented';
import { Spinner } from '@/components/ui/Spinner';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useModerationFeed, type Stream } from '@/lib/announcements';
import { useProfile } from '@/lib/profile';

/** The administration's news, and both streams for moderation (hidden posts included). */
export default function AdminNews() {
  const { t } = useTranslation();
  const router = useRouter();
  const profile = useProfile();
  const [stream, setStream] = useState<Stream>('admin');
  const feed = useModerationFeed(stream);
  const isAdmin = profile.data?.role === 'admin';

  return (
    <Screen width="reading">
      <AreaHeader
        title={t('admin.news.title')}
        subtitle={t('admin.news.subtitle', { university: profile.data?.university.name ?? '' })}
        settingsHref="/admin/settings"
      />
      <View className="mt-4 gap-5">
        {isAdmin ? <Button label={t('posts.newNews')} icon="plus" size="lg" fullWidth onPress={() => router.push('/admin/news/compose')} /> : null}
        <Segmented<Stream>
          label={t('admin.news.streams')}
          value={stream}
          onChange={setStream}
          options={[
            { value: 'admin', label: t('admin.news.administration') },
            { value: 'club', label: t('admin.news.clubs') },
          ]}
        />
        <Text variant="caption" tone="ink-2">
          {t('admin.news.moderationHint')}
        </Text>
        {feed.isPending ? (
          <Spinner className="mt-6" />
        ) : feed.isError ? (
          <Notice tone="danger">{t('announcements.loadError')}</Notice>
        ) : feed.data.length === 0 ? (
          <EmptyLine icon="announcements">{t('admin.news.empty')}</EmptyLine>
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
      </View>
    </Screen>
  );
}
