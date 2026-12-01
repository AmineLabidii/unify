import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaHeader } from '@/components/area/AreaHeader';
import { Screen } from '@/components/layout/Screen';
import { ListRow } from '@/components/ui/ListRow';
import { Surface } from '@/components/ui/Surface';

/** The owner's moderation, for every university: posts, the lost-and-found board, shared folders. */
export default function Moderation() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Screen width="reading">
      <AreaHeader title={t('admin.moderation.title')} subtitle={t('admin.moderation.subtitle')} settingsHref="/admin/settings" />
      <View className="mt-4">
        <Surface>
          <ListRow
            icon="announcements"
            title={t('admin.moderation.postsTitle')}
            subtitle={t('admin.moderation.postsBody')}
            onPress={() => router.push('/admin/moderation/posts')}
            divider
          />
          <ListRow
            icon="hand"
            title={t('admin.moderation.lostTitle')}
            subtitle={t('admin.moderation.lostBody')}
            onPress={() => router.push('/admin/moderation/lost')}
            divider
          />
          <ListRow
            icon="folder"
            title={t('admin.moderation.foldersTitle')}
            subtitle={t('admin.moderation.foldersBody')}
            onPress={() => router.push('/admin/moderation/folders')}
          />
        </Surface>
      </View>
    </Screen>
  );
}
