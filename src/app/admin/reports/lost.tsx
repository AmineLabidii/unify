import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { RemoveWithReason } from '@/components/admin/RemoveWithReason';
import { Screen } from '@/components/layout/Screen';
import { Notice } from '@/components/ui/Notice';
import { EmptyLine } from '@/components/ui/Section';
import { Segmented } from '@/components/ui/Segmented';
import { Spinner } from '@/components/ui/Spinner';
import { Surface } from '@/components/ui/Surface';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { useLostItems, useRemoveLostItem, type LostKind } from '@/lib/campus';
import { formatDate } from '@/lib/format';

/** Admins: the university's lost-and-found board, with Remove (a reason is required, audited). */
export default function AdminLostScreen() {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const [kind, setKind] = useState<LostKind>('found');
  const items = useLostItems(kind);
  const remove = useRemoveLostItem();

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
        {remove.error ? <Notice tone="danger">{tx(t, `admin.moderation.errors.${remove.error.code}`)}</Notice> : null}
        {items.isPending ? (
          <Spinner className="mt-6" />
        ) : items.isError ? (
          <Notice tone="danger">{t('campus.loadError')}</Notice>
        ) : items.data.length === 0 ? (
          <EmptyLine icon="checkCircle">{t('admin.moderation.empty')}</EmptyLine>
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
              {item.description ? (
                <Text variant="body" tone="ink-2">
                  {item.description}
                </Text>
              ) : null}
              <RemoveWithReason
                pending={remove.isPending && remove.variables?.id === item.id}
                onRemove={(reason) => remove.mutate({ id: item.id, mine: false, reason })}
              />
            </Surface>
          ))
        )}
      </View>
    </Screen>
  );
}
