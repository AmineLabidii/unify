import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { tx } from '@/i18n/tx';
import { usePostLostItem, type LostKind } from '@/lib/campus';

/** Post to the lost-and-found board. */
export default function PostLostItem() {
  const { t } = useTranslation();
  const router = useRouter();
  const post = usePostLostItem();
  const [kind, setKind] = useState<LostKind>('found');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [place, setPlace] = useState('');
  const [contact, setContact] = useState('');

  return (
    <Screen width="form" safeTop={false} keyboard>
      <View className="gap-5 pt-4">
        <View className="gap-2">
          <Text variant="label">{t('campus.lost.kindLabel')}</Text>
          <Segmented<LostKind>
            label={t('campus.lost.kindLabel')}
            value={kind}
            onChange={setKind}
            options={[
              { value: 'found', label: t('campus.lost.kindFound'), icon: 'package' },
              { value: 'lost', label: t('campus.lost.kindLost'), icon: 'search' },
            ]}
          />
        </View>
        <TextField label={t('campus.lost.title')} hint={t('campus.lost.titleHint')} value={title} onChangeText={setTitle} maxLength={120} />
        <TextField label={t('campus.lost.description')} value={description} onChangeText={setDescription} multiline maxLength={1000} />
        <TextField label={t('campus.lost.place')} hint={t('campus.lost.placeHint')} value={place} onChangeText={setPlace} maxLength={200} />
        <TextField label={t('campus.lost.contact')} hint={t('campus.lost.contactHint')} value={contact} onChangeText={setContact} maxLength={200} />
        {post.error ? <Notice tone="danger">{tx(t, `campus.errors.${post.error.code}`)}</Notice> : null}
        <Button
          label={t('campus.lost.publish')}
          icon="send"
          size="lg"
          fullWidth
          loading={post.isPending}
          onPress={() =>
            post.mutate(
              { kind, title: title.trim(), description: description.trim() || null, place: place.trim() || null, contact: contact.trim() || null },
              { onSuccess: () => router.back() },
            )
          }
        />
      </View>
    </Screen>
  );
}
