import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PostDetail } from '@/components/posts/PostDetail';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Section } from '@/components/ui/Section';
import { SkeletonDetail } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { tx } from '@/i18n/tx';
import { useDeletePost, useModeratePost, usePost } from '@/lib/announcements';
import { useProfile } from '@/lib/profile';
import { useSession } from '@/lib/auth';

/** A post in the console: the administration edits or deletes its own news; the owner hides or restores. */
export default function AdminPost() {
  const { t } = useTranslation();
  const router = useRouter();
  const session = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const post = usePost(id);
  const moderate = useModeratePost();
  const remove = useDeletePost();
  const [reason, setReason] = useState('');
  const [hiding, setHiding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const profile = useProfile();
  const mine = session.status === 'signed-in' && post.data?.authorId === session.userId;
  const moderates = profile.data?.role === 'owner';
  const error = moderate.error ?? remove.error;

  return (
    <Screen width="reading" safeTop={false} keyboard>
      <View className="pt-4">
        {post.isPending ? (
          <SkeletonDetail />
        ) : !post.data ? (
          <Notice tone="info">{t('announcements.notFound')}</Notice>
        ) : (
          <PostDetail post={post.data}>
            <View className="gap-3">
              {error ? <Notice tone="danger">{tx(t, `posts.errors.${error.code}`)}</Notice> : null}
              {mine ? (
                <Button label={t('posts.edit')} icon="edit" variant="outline" onPress={() => router.push({ pathname: '/admin/news/compose', params: { id: post.data!.id } })} />
              ) : null}
              {moderates ? (
                <Section title={post.data.status === 'hidden' ? t('posts.moderation.restore') : t('posts.moderation.hide')} first>
                  {post.data.status === 'hidden' ? (
                    <Button
                      label={t('posts.moderation.restore')}
                      icon="eye"
                      variant="secondary"
                      loading={moderate.isPending}
                      onPress={() => moderate.mutate({ id: post.data!.id, hide: false, reason: null })}
                    />
                  ) : hiding ? (
                    <View className="gap-3">
                      <TextField label={t('posts.moderation.reason')} value={reason} onChangeText={setReason} multiline maxLength={500} />
                      <View className="flex-row flex-wrap gap-3">
                        <Button
                          label={t('posts.moderation.hideConfirm')}
                          icon="eyeOff"
                          variant="danger"
                          loading={moderate.isPending}
                          onPress={() => moderate.mutate({ id: post.data!.id, hide: true, reason: reason.trim() || null }, { onSuccess: () => setHiding(false) })}
                        />
                        <Button label={t('common.cancel')} variant="ghost" onPress={() => setHiding(false)} />
                      </View>
                    </View>
                  ) : (
                    <Button label={t('posts.moderation.hide')} icon="eyeOff" variant="outline" onPress={() => setHiding(true)} />
                  )}
                </Section>
              ) : null}
              {mine ? (
                confirmDelete ? (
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
                      <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirmDelete(false)} />
                    </View>
                  </View>
                ) : (
                  <Button label={t('posts.delete')} variant="danger" icon="trash" onPress={() => setConfirmDelete(true)} />
                )
              ) : null}
            </View>
          </PostDetail>
        )}
      </View>
    </Screen>
  );
}
