import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FollowButton } from '@/components/posts/FollowButton';
import { PostRow } from '@/components/posts/PostRow';
import { Screen } from '@/components/layout/Screen';
import { Avatar } from '@/components/ui/Avatar';
import { Notice } from '@/components/ui/Notice';
import { EmptyLine, Section } from '@/components/ui/Section';
import { Spinner } from '@/components/ui/Spinner';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useClubPosts, useClubs, type Post } from '@/lib/announcements';

/** A club's page: what it does, Follow, and its events (coming up first). */
export default function ClubPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const clubs = useClubs();
  const posts = useClubPosts(id);
  const club = clubs.data?.find((c) => c.id === id);
  const now = new Date().toISOString();
  const published = (posts.data ?? []).filter((p) => p.status === 'published');
  const upcoming = published.filter((p) => p.startsAt && p.startsAt >= now).sort((a, b) => (a.startsAt! < b.startsAt! ? -1 : 1));
  const earlier = published.filter((p) => !upcoming.includes(p));
  const open = (p: Post) => router.push({ pathname: '/announcements/[id]', params: { id: p.id } });

  if (clubs.isPending) {
    return (
      <Screen width="reading" safeTop={false}>
        <Spinner className="mt-10" />
      </Screen>
    );
  }
  if (!club) {
    return (
      <Screen width="reading" safeTop={false}>
        <Notice tone="info" className="mt-6">
          {t('announcements.notFound')}
        </Notice>
      </Screen>
    );
  }

  const list = (items: Post[]) => (
    <Surface>
      {items.map((p, i) => (
        <PostRow key={p.id} post={p} divider={i < items.length - 1} onPress={() => open(p)} />
      ))}
    </Surface>
  );

  return (
    <Screen width="reading" safeTop={false}>
      <Stack.Screen options={{ title: club.name }} />
      <View className="gap-5 pt-4">
        <View className="flex-row items-center gap-4">
          <Avatar name={club.name} />
          <View className="flex-1 gap-0.5">
            <Text variant="heading" accessibilityRole="header">
              {club.name}
            </Text>
            <Text variant="caption" tone="ink-2">
              {t('announcements.clubs.followers', { count: club.followers })}
            </Text>
          </View>
        </View>
        {club.description ? <Text variant="body">{club.description}</Text> : null}
        <FollowButton club={club} fullWidth />
        <Section title={t('announcements.club.upcoming')} first>
          {upcoming.length ? list(upcoming) : <EmptyLine icon="calendar">{t('announcements.club.none')}</EmptyLine>}
        </Section>
        {earlier.length ? (
          <Section title={t('announcements.club.past')} first>
            {list(earlier)}
          </Section>
        ) : null}
      </View>
    </Screen>
  );
}
