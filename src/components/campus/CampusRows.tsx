import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { IconName } from '@/components/ui/Icon';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Tag, type TagTone } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import type { LostItem, Report, ReportCategory, ReportStatus } from '@/lib/campus';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';

export const REPORT_ICON: Record<ReportCategory, IconName> = {
  electricity: 'bulb',
  plumbing: 'drop',
  it: 'desktop',
  furniture: 'chair',
  cleaning: 'broom',
  heating: 'thermometer',
  safety: 'firstAid',
  other: 'question',
};

export const REPORT_TONE: Record<ReportStatus, TagTone> = { open: 'sea', in_progress: 'honey', resolved: 'leaf', closed: 'neutral' };

function RowShell({ children, onPress, label, divider }: { children: React.ReactNode; onPress: () => void; label: string; divider: boolean }) {
  return (
    <PressableScale
      scaleTo={0.99}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={cn('flex-row gap-3 p-4 active:bg-surface-2', divider && 'border-b border-line')}
    >
      {children}
    </PressableScale>
  );
}

export function LostRow({ item, mine, onPress, divider }: { item: LostItem; mine: boolean; onPress: () => void; divider: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const found = item.kind === 'found';
  return (
    <RowShell onPress={onPress} divider={divider} label={[item.title, item.place, formatDate(item.createdAt, localeTag)].filter(Boolean).join(', ')}>
      <View className={cn('h-12 w-12 items-center justify-center rounded-md', found ? 'bg-primary-soft' : 'bg-honey-soft')} style={{ borderCurve: 'continuous' }}>
        <Icon name={found ? 'package' : 'search'} size={24} color={found ? colors['on-primary-soft'] : colors.honey} weight="duotone" />
      </View>
      <View className="flex-1 gap-1">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text variant="body-strong" className="shrink">
            {item.title}
          </Text>
          {mine ? <Tag label={t('campus.lost.mine')} tone="leaf" /> : null}
        </View>
        {item.place ? (
          <View className="flex-row items-center gap-1.5">
            <Icon name="pin" size={14} color={colors['ink-3']} />
            <Text variant="caption" tone="ink-2" className="flex-1" numberOfLines={1}>
              {item.place}
            </Text>
          </View>
        ) : null}
        <Text variant="caption" tone="ink-3">
          {t('campus.lost.posted', { date: formatDate(item.createdAt, localeTag) })}
        </Text>
      </View>
    </RowShell>
  );
}

export function ReportRow({ report, onPress, divider }: { report: Report; onPress: () => void; divider: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const status = tx(t, `campus.report.status.${report.status}`);
  return (
    <RowShell onPress={onPress} divider={divider} label={[tx(t, `campus.report.categories.${report.category}`), report.place, status].join(', ')}>
      <View className="h-12 w-12 items-center justify-center rounded-md bg-surface-2" style={{ borderCurve: 'continuous' }}>
        <Icon name={REPORT_ICON[report.category]} size={24} color={colors['ink-2']} weight="duotone" />
      </View>
      <View className="flex-1 gap-1">
        <View className="flex-row flex-wrap items-center gap-2">
          <Tag label={status} tone={REPORT_TONE[report.status]} />
          <Text variant="caption" tone="ink-3">
            {formatDate(report.updatedAt, localeTag)}
          </Text>
        </View>
        <Text variant="body-strong" numberOfLines={1}>
          {report.place}
        </Text>
        <Text variant="caption" tone="ink-2" numberOfLines={2}>
          {report.description}
        </Text>
      </View>
    </RowShell>
  );
}
