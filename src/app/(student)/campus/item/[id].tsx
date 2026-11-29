import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LostPhoto, PhotoPicker } from '@/components/campus/PhotoPicker';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Spinner } from '@/components/ui/Spinner';
import { Surface } from '@/components/ui/Surface';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { useSession } from '@/lib/auth';
import { useLostItem, useLostPhotoUrls, useRemoveLostItem, useRemoveLostPhoto, useResolveLostItem, useSetLostPhoto } from '@/lib/campus';
import { formatDate } from '@/lib/format';
import { useProfile } from '@/lib/profile';
import { useTheme } from '@/theme/ThemeProvider';

/** A lost or found item: its photo, what, where, how to get it back; the poster marks it resolved. */
export default function LostItemScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const session = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const item = useLostItem(id);
  const profile = useProfile();
  const photos = useLostPhotoUrls([item.data?.photoPath]);
  const resolve = useResolveLostItem();
  const remove = useRemoveLostItem();
  const setPhoto = useSetLostPhoto();
  const removePhoto = useRemoveLostPhoto();
  const [confirm, setConfirm] = useState(false);
  const mine = session.status === 'signed-in' && item.data?.reporterId === session.userId;
  const photoUrl = item.data?.photoPath ? photos.data?.[item.data.photoPath] : undefined;
  const error = resolve.error ?? remove.error ?? setPhoto.error ?? removePhoto.error;

  return (
    <Screen width="reading" safeTop={false}>
      <View className="gap-5 pt-4">
        {item.isPending ? (
          <Spinner className="mt-6" />
        ) : !item.data ? (
          <Notice tone="info">{resolve.isSuccess ? t('campus.lost.resolved') : t('campus.lost.notFound')}</Notice>
        ) : (
          <>
            {photoUrl ? <LostPhoto uri={photoUrl} alt={t('campus.lost.photo.alt', { title: item.data.title })} background={colors['surface-2']} /> : null}
            <View className="gap-3">
              <View className="flex-row gap-2">
                <Tag label={item.data.kind === 'found' ? t('campus.lost.found') : t('campus.lost.lost')} tone={item.data.kind === 'found' ? 'leaf' : 'honey'} />
                {mine ? <Tag label={t('campus.lost.mine')} tone="neutral" /> : null}
              </View>
              <Text variant="title" accessibilityRole="header">
                {item.data.title}
              </Text>
              <Text variant="caption" tone="ink-3">
                {t('campus.lost.posted', { date: formatDate(item.data.createdAt, localeTag) })}
              </Text>
            </View>
            {item.data.description ? <Text variant="body">{item.data.description}</Text> : null}
            {item.data.place || item.data.contact ? (
              <Surface className="gap-3 p-4">
                {item.data.place ? (
                  <View className="flex-row items-start gap-3">
                    <Icon name="pin" size={20} color={colors['ink-2']} />
                    <View className="flex-1 gap-0.5">
                      <Text variant="caption" tone="ink-2">{t('campus.lost.where')}</Text>
                      <Text variant="body">{item.data.place}</Text>
                    </View>
                  </View>
                ) : null}
                {item.data.contact ? (
                  <View className="flex-row items-start gap-3">
                    <Icon name="hand" size={20} color={colors['ink-2']} />
                    <View className="flex-1 gap-0.5">
                      <Text variant="caption" tone="ink-2">{t('campus.lost.getBack')}</Text>
                      <Text variant="body">{item.data.contact}</Text>
                    </View>
                  </View>
                ) : null}
              </Surface>
            ) : null}
            {error ? <Notice tone="danger">{tx(t, `campus.errors.${error.code}`)}</Notice> : null}
            {mine ? (
              <View className="gap-3">
                <PhotoPicker
                  uri={item.data.photoPath}
                  alt={t('campus.lost.photo.alt', { title: item.data.title })}
                  showImage={false}
                  busy={setPhoto.isPending || removePhoto.isPending}
                  onPick={(photo) => setPhoto.mutate({ item: item.data!, universityId: profile.data?.university.id ?? '', photo })}
                  onRemove={() => removePhoto.mutate({ item: item.data!, mine: true, reason: null })}
                />
                <Button
                  label={item.data.kind === 'lost' ? t('campus.lost.resolveLost') : t('campus.lost.resolveFound')}
                  icon="checkCircle"
                  loading={resolve.isPending}
                  onPress={() => resolve.mutate(item.data!.id, { onSuccess: () => router.back() })}
                />
                {confirm ? (
                  <Button
                    label={t('campus.lost.delete')}
                    variant="danger"
                    icon="trash"
                    loading={remove.isPending}
                    onPress={() =>
                      remove.mutate({ id: item.data!.id, mine: true, reason: null, photoPath: item.data!.photoPath }, { onSuccess: () => router.back() })
                    }
                  />
                ) : (
                  <Button label={t('campus.lost.delete')} variant="danger" icon="trash" onPress={() => setConfirm(true)} />
                )}
              </View>
            ) : null}
          </>
        )}
      </View>
    </Screen>
  );
}
