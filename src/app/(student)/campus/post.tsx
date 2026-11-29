import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PhotoPicker } from '@/components/campus/PhotoPicker';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { tx } from '@/i18n/tx';
import { usePostLostItem, type LostKind } from '@/lib/campus';
import type { PickedPhoto } from '@/lib/photo';
import { useProfile } from '@/lib/profile';

/** Post to the lost-and-found board, with an optional photo. */
export default function PostLostItem() {
  const { t } = useTranslation();
  const router = useRouter();
  const profile = useProfile();
  const post = usePostLostItem();
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [photoFailed, setPhotoFailed] = useState<string | null>(null);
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
        <View className="gap-2">
          <Text variant="label">{t('campus.lost.photo.label')}</Text>
          <Text variant="caption" tone="ink-2">
            {t('campus.lost.photo.hint')}
          </Text>
          <PhotoPicker uri={photo?.uri ?? null} alt={t('campus.lost.photo.picked')} onPick={setPhoto} onRemove={() => setPhoto(null)} />
        </View>
        {post.error ? <Notice tone="danger">{tx(t, `campus.errors.${post.error.code}`)}</Notice> : null}
        {photoFailed ? (
          <Notice tone="info">
            <View className="gap-2">
              <Text variant="body">{t('campus.lost.photo.failed')}</Text>
              <View className="items-start">
                <Button
                  label={t('campus.lost.openPost')}
                  variant="ghost"
                  onPress={() => router.replace({ pathname: '/campus/item/[id]', params: { id: photoFailed } })}
                />
              </View>
            </View>
          </Notice>
        ) : null}
        <Button
          label={t('campus.lost.publish')}
          icon="send"
          size="lg"
          fullWidth
          loading={post.isPending}
          disabled={photoFailed !== null}
          onPress={() =>
            post.mutate(
              {
                item: { kind, title: title.trim(), description: description.trim() || null, place: place.trim() || null, contact: contact.trim() || null },
                photo,
                universityId: profile.data?.university.id ?? '',
              },
              { onSuccess: (result) => (result.photoFailed ? setPhotoFailed(result.id) : router.back()) },
            )
          }
        />
      </View>
    </Screen>
  );
}
