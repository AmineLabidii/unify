import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PostComposer } from '@/components/posts/PostComposer';
import { Screen } from '@/components/layout/Screen';
import { usePost, useSavePost } from '@/lib/announcements';
import { Spinner } from '@/components/ui/Spinner';

/** New administration news, or editing it (?id=…). */
export default function AdminCompose() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = usePost(id);
  const save = useSavePost();
  return (
    <Screen width="form" safeTop={false} keyboard>
      {id ? <Stack.Screen options={{ title: t('posts.edit') }} /> : null}
      <View className="pt-4">
        {id && existing.isPending ? (
          <Spinner className="mt-6" />
        ) : (
          <PostComposer
            stream="admin"
            initial={existing.data ?? null}
            saving={save.isPending}
            error={save.error}
            onSubmit={(draft) => save.mutate({ id, draft, stream: 'admin' }, { onSuccess: () => router.back() })}
          />
        )}
      </View>
    </Screen>
  );
}
