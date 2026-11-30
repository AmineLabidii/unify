import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaHeader } from '@/components/area/AreaHeader';
import { Logo } from '@/components/brand/Logo';
import { PostRow } from '@/components/posts/PostRow';
import { Screen } from '@/components/layout/Screen';
import { useLayout } from '@/components/layout/useLayout';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Section } from '@/components/ui/Section';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useClubPosts, useClubs, useUpdateMyClub } from '@/lib/announcements';
import { useProfile } from '@/lib/profile';

/** The club studio: post an event, see your posts (and anything the administration hid), edit your profile. */
export default function ClubStudio() {
  const { t } = useTranslation();
  const router = useRouter();
  const { wide } = useLayout();
  const profile = useProfile();
  const clubId = profile.data?.club?.id;
  const posts = useClubPosts(clubId);
  const clubs = useClubs();
  const club = clubs.data?.find((c) => c.id === clubId);
  const updateClub = useUpdateMyClub();
  const [description, setDescription] = useState<string | null>(null);

  const list = (
    <Section title={t('clubStudio.posts')} first>
      {posts.isPending ? (
        <SkeletonList />
      ) : posts.isError ? (
        <Notice tone="danger">{t('announcements.loadError')}</Notice>
      ) : posts.data.length === 0 ? (
        <EmptyState icon="calendar">{t('clubStudio.empty')}</EmptyState>
      ) : (
        <Surface>
          {posts.data.map((p, i) => (
            <PostRow
              key={p.id}
              post={p}
              showStatus
              divider={i < posts.data.length - 1}
              onPress={() => router.push({ pathname: '/club/post/[id]', params: { id: p.id } })}
            />
          ))}
        </Surface>
      )}
    </Section>
  );

  const profileCard = (
    <Section title={t('clubStudio.profile')} first={wide}>
      <Surface className="gap-4 p-4">
        {club ? (
          <Text variant="caption" tone="ink-2">
            {t('clubStudio.followers', { count: club.followers })}
          </Text>
        ) : null}
        <TextField
          label={t('clubStudio.description')}
          hint={t('clubStudio.descriptionHint')}
          value={description ?? club?.description ?? ''}
          onChangeText={setDescription}
          multiline
          maxLength={2000}
        />
        {updateClub.isSuccess && description === null ? <Notice tone="success">{t('clubStudio.saved')}</Notice> : null}
        <Button
          label={t('clubStudio.saveProfile')}
          variant="outline"
          disabled={description === null}
          loading={updateClub.isPending}
          onPress={() => updateClub.mutate(description ?? '', { onSuccess: () => setDescription(null) })}
        />
      </Surface>
    </Section>
  );

  return (
    <Screen width={wide ? 'content' : 'reading'} onRefresh={() => Promise.all([posts.refetch(), clubs.refetch()])}>
      <View className="pt-6">
        <Logo size={24} />
      </View>
      <AreaHeader
        title={profile.data?.club?.name ?? t('clubStudio.title')}
        subtitle={t('clubStudio.subtitle', { university: profile.data?.university.name ?? '' })}
        settingsHref="/club/settings"
      />
      <View className="mt-4">
        <Button label={t('posts.newEvent')} icon="plus" size="lg" fullWidth={!wide} onPress={() => router.push('/club/compose')} />
      </View>
      {wide ? (
        <View className="mt-8 flex-row gap-10">
          <View className="flex-[1.4]">{list}</View>
          <View className="flex-1">{profileCard}</View>
        </View>
      ) : (
        <View className="mt-8 gap-8">
          {list}
          {profileCard}
        </View>
      )}
    </Screen>
  );
}
