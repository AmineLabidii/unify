import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PostDetail } from '@/components/posts/PostDetail';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Spinner } from '@/components/ui/Spinner';
import { Text } from '@/components/ui/Text';
import { useDeletePost, usePost } from '@/lib/announcements';

/** One of the club's own posts: edit or delete it, and see a hidden post's reason. */
export default function ClubPost() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const post = usePost(id);
  const remove = useDeletePost();
  const [confirm, setConfirm] = useState(false);

  return (
    <Screen width="reading" safeTop={false}>
      <View className="pt-4">
        {post.isPending ? (
          <Spinner className="mt-6" />
        ) : !post.data ? (
          <Notice tone="info">{t('announcements.notFound')}</Notice>
        ) : (
          <PostDetail post={post.data}>
            <View className="gap-3">
              <Button label={t('posts.edit')} icon="edit" variant="outline" onPress={() => router.push({ pathname: '/club/compose', params: { id: post.data!.id } })} />
              {confirm ? (
                <View className="gap-3">
                  <Text variant="body">{t('posts.confirmDelete')}</Text>
                  <View className="flex-row flex-wrap gap-3">
                    <Button
                      label={t('posts.deleteConfirm')}
                      variant="danger"
                      icon="trash"
                      loading={remove.isPending}
                      onPress={() => remove.mutate(post.data!.id, { onSuccess: () => router.back() })}
                    />
                    <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirm(false)} />
                  </View>
                </View>
              ) : (
                <Button label={t('posts.delete')} variant="danger" icon="trash" onPress={() => setConfirm(true)} />
              )}
            </View>
          </PostDetail>
        )}
      </View>
    </Screen>
  );
}
