import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import type { IconName } from '@/components/ui/Icon';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import type { Folder, Resource } from '@/lib/study';
import { useTheme } from '@/theme/ThemeProvider';

export function fileIcon(mime: string | null): IconName {
  if (!mime) return 'folder';
  if (mime.startsWith('image/')) return 'image';
  if (mime === 'application/pdf') return 'filePdf';
  if (mime.startsWith('video/')) return 'video';
  return 'file';
}

export function fileSize(bytes: number | null, localeTag: string): string {
  if (bytes === null) return '';
  const units = ['B', 'KB', 'MB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${new Intl.NumberFormat(localeTag, { maximumFractionDigits: unit ? 1 : 0 }).format(value)} ${units[unit]}`;
}

export function FolderRow({ folder, mine, onPress, divider }: { folder: Folder; mine: boolean; onPress: () => void; divider: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const visibility = folder.visibility === 'public' ? t('study.resources.public') : t('study.resources.private');
  return (
    <PressableScale
      scaleTo={0.99}
      accessibilityRole="button"
      accessibilityLabel={[folder.name, folder.subject, visibility].filter(Boolean).join(', ')}
      onPress={onPress}
      className={cn('flex-row items-center gap-3 p-4 active:bg-surface-2', divider && 'border-b border-line')}
    >
      <View className={cn('h-12 w-12 items-center justify-center rounded-md', folder.visibility === 'public' ? 'bg-primary-soft' : 'bg-surface-2')} style={{ borderCurve: 'continuous' }}>
        <Icon name={folder.visibility === 'public' ? 'folder' : 'lock'} size={24} color={folder.visibility === 'public' ? colors['on-primary-soft'] : colors['ink-2']} weight="duotone" />
      </View>
      <View className="flex-1 gap-1">
        <Text variant="body-strong" numberOfLines={1}>
          {folder.name}
        </Text>
        <View className="flex-row flex-wrap items-center gap-2">
          <Tag label={visibility} tone={folder.visibility === 'public' ? 'leaf' : 'neutral'} />
          {mine ? <Tag label={t('study.resources.yours')} tone="zhar" /> : null}
        </View>
        <Text variant="caption" tone="ink-3">
          {[folder.subject, formatDate(folder.updatedAt, localeTag)].filter(Boolean).join(', ')}
        </Text>
      </View>
      <Icon name="forward" size={18} color={colors['ink-3']} />
    </PressableScale>
  );
}

export function FileRow({
  file,
  divider,
  onDelete,
  deleting,
  children,
}: {
  file: Resource;
  divider: boolean;
  /** Shown to the folder's owner: a red bin at the end of the name row. */
  onDelete?: () => void;
  deleting?: boolean;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  return (
    <View className={cn('gap-3 p-4', divider && 'border-b border-line')}>
      <View className="flex-row items-center gap-3">
        <Icon name={fileIcon(file.mimeType)} size={26} color={colors['ink-2']} weight="duotone" />
        <View className="flex-1 gap-0.5">
          <Text variant="body-strong" numberOfLines={2}>
            {file.name}
          </Text>
          <Text variant="caption" tone="ink-3">
            {[fileSize(file.sizeBytes, localeTag), formatDate(file.createdAt, localeTag)].filter(Boolean).join(', ')}
          </Text>
        </View>
        {onDelete ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('study.resources.deleteFile', { name: file.name })}
            accessibilityState={{ disabled: !!deleting, busy: !!deleting }}
            disabled={deleting}
            onPress={onDelete}
            hitSlop={4}
            className="h-11 w-11 items-center justify-center rounded-full active:bg-danger-soft"
            style={{ opacity: deleting ? 0.5 : 1 }}
          >
            <Icon name="trash" size={22} color={colors.danger} />
          </Pressable>
        ) : null}
      </View>
      {children ? <View className="flex-row flex-wrap gap-2">{children}</View> : null}
    </View>
  );
}
