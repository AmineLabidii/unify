import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { FollowButton } from '@/components/posts/FollowButton';
import { Screen } from '@/components/layout/Screen';
import { Avatar } from '@/components/ui/Avatar';
import { Notice } from '@/components/ui/Notice';
import { EmptyLine } from '@/components/ui/Section';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useClubs } from '@/lib/announcements';

/** Every club at the university, with how many people follow it and what's coming up. */
export default function Clubs() {
  const { t } = useTranslation();
  const router = useRouter();
  const clubs = useClubs();

  return (
    <Screen width="reading" safeTop={false}>
      <View className="gap-4 pt-4">
        <Text variant="body" tone="ink-2">
          {t('announcements.clubs.subtitle')}
        </Text>
        {clubs.isPending ? (
          <ActivityIndicator className="mt-6" />
        ) : clubs.isError ? (
          <Notice tone="danger">{t('announcements.loadError')}</Notice>
        ) : clubs.data.length === 0 ? (
          <EmptyLine icon="users">{t('announcements.clubs.empty')}</EmptyLine>
        ) : (
          <Surface>
            {clubs.data.map((club, i) => (
              <View key={club.id} className={i < clubs.data.length - 1 ? 'flex-row items-center gap-3 border-b border-line p-4' : 'flex-row items-center gap-3 p-4'}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={club.name}
                  onPress={() => router.push({ pathname: '/announcements/club/[id]', params: { id: club.id } })}
                  className="flex-1 flex-row items-center gap-3"
                >
                  <Avatar name={club.name} />
                  <View className="flex-1 gap-0.5">
                    <Text variant="body-strong">{club.name}</Text>
                    <Text variant="caption" tone="ink-2">
                      {[
                        t('announcements.clubs.followers', { count: club.followers }),
                        club.upcoming ? t('announcements.clubs.upcoming', { count: club.upcoming }) : null,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </Text>
                  </View>
                </Pressable>
                <FollowButton club={club} />
              </View>
            ))}
          </Surface>
        )}
      </View>
    </Screen>
  );
}
