import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { RemoveWithReason } from '@/components/admin/RemoveWithReason';
import { LostPhoto } from '@/components/campus/PhotoPicker';
import { Screen } from '@/components/layout/Screen';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Segmented } from '@/components/ui/Segmented';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { useLostItems, useLostPhotoUrls, useRemoveLostItem, useRemoveLostPhoto, type LostKind } from '@/lib/campus';
import { formatDate } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Admins: the university's lost-and-found board. Remove a photo or a whole post; either needs a
 * reason, which goes on the audit trail.
 */
export default function AdminLostScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const [kind, setKind] = useState<LostKind>('found');
  const items = useLostItems(kind);
  const photos = useLostPhotoUrls(items.data?.map((item) => item.photoPath) ?? []);
  const remove = useRemoveLostItem();
  const removePhoto = useRemoveLostPhoto();
  const error = remove.error ?? removePhoto.error;

  return (
    <Screen width="reading" safeTop={false}>
      <View className="gap-5 pt-4">
        <Text variant="body" tone="ink-2">
          {t('admin.moderation.lostBody')}
        </Text>
        <Segmented<LostKind>
          label={t('admin.moderation.lostTitle')}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'found', label: t('campus.lost.found') },
            { value: 'lost', label: t('campus.lost.lost') },
          ]}
        />
        {error ? <Notice tone="danger">{tx(t, `admin.moderation.errors.${error.code}`)}</Notice> : null}
        {items.isPending ? (
          <SkeletonList />
        ) : items.isError ? (
          <Notice tone="danger">{t('campus.loadError')}</Notice>
        ) : items.data.length === 0 ? (
          <EmptyState icon="checkCircle">{t('admin.moderation.empty')}</EmptyState>
        ) : (
          items.data.map((item) => (
            <Surface key={item.id} className="gap-3 p-4">
              <View className="flex-row flex-wrap items-center gap-2">
                <Tag label={item.kind === 'found' ? t('campus.lost.found') : t('campus.lost.lost')} tone={item.kind === 'found' ? 'leaf' : 'zhar'} />
                <Text variant="caption" tone="ink-3">
                  {[item.place, formatDate(item.createdAt, localeTag)].filter(Boolean).join(t('common.listSeparator'))}
                </Text>
              </View>
              <Text variant="body-strong">{item.title}</Text>
              {item.photoPath && photos.data?.[item.photoPath] ? (
                <LostPhoto
                  uri={photos.data[item.photoPath]!}
                  alt={t('campus.lost.photo.alt', { title: item.title })}
                  background={colors['surface-2']}
                  fit="contain"
                />
              ) : null}
              {item.description ? (
                <Text variant="body" tone="ink-2">
                  {item.description}
                </Text>
              ) : null}
              <View className="gap-3">
                {item.photoPath ? (
                  <RemoveWithReason
                    label={t('admin.moderation.removePhoto')}
                    pending={removePhoto.isPending && removePhoto.variables?.item.id === item.id}
                    onRemove={(reason) => removePhoto.mutate({ item, mine: false, reason })}
                  />
                ) : null}
                <RemoveWithReason
                  label={item.photoPath ? t('admin.moderation.removePost') : undefined}
                  pending={remove.isPending && remove.variables?.id === item.id}
                  onRemove={(reason) => remove.mutate({ id: item.id, mine: false, reason, photoPath: item.photoPath })}
                />
              </View>
            </Surface>
          ))
        )}
      </View>
    </Screen>
  );
}
