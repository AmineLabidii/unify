import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { RemoveWithReason } from '@/components/admin/RemoveWithReason';
import { Screen } from '@/components/layout/Screen';
import { Notice } from '@/components/ui/Notice';
import { EmptyLine } from '@/components/ui/Section';
import { Spinner } from '@/components/ui/Spinner';
import { Surface } from '@/components/ui/Surface';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { formatDate } from '@/lib/format';
import { useDeleteFolder, useFolders } from '@/lib/study';

/**
 * Admins: the university's shared study folders, with Remove (a reason is required, audited).
 * Private folders never appear here: the database only shows admins the shared ones.
 */
export default function AdminFoldersScreen() {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const folders = useFolders();
  const remove = useDeleteFolder();
  const shared = (folders.data ?? []).filter((f) => f.visibility === 'public');

  return (
    <Screen width="reading" safeTop={false}>
      <View className="gap-5 pt-4">
        <Text variant="body" tone="ink-2">
          {t('admin.moderation.foldersBody')}
        </Text>
        {remove.error ? <Notice tone="danger">{tx(t, `admin.moderation.errors.${remove.error.code}`)}</Notice> : null}
        {folders.isPending ? (
          <Spinner className="mt-6" />
        ) : folders.isError ? (
          <Notice tone="danger">{t('study.resources.errors.unknown')}</Notice>
        ) : shared.length === 0 ? (
          <EmptyLine icon="checkCircle">{t('admin.moderation.empty')}</EmptyLine>
        ) : (
          shared.map((folder) => (
            <Surface key={folder.id} className="gap-3 p-4">
              <View className="flex-row flex-wrap items-center gap-2">
                {folder.subject ? <Tag label={folder.subject} tone="sea" /> : null}
                <Text variant="caption" tone="ink-3">
                  {formatDate(folder.updatedAt, localeTag)}
                </Text>
              </View>
              <Text variant="body-strong">{folder.name}</Text>
              <RemoveWithReason
                pending={remove.isPending && remove.variables?.id === folder.id}
                onRemove={(reason) => remove.mutate({ id: folder.id, mine: false, reason, paths: [] })}
              />
            </Surface>
          ))
        )}
      </View>
    </Screen>
  );
}
