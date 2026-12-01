import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaHeader } from '@/components/area/AreaHeader';
import { RoleGate } from '@/components/auth/RoleGate';
import { Screen } from '@/components/layout/Screen';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import i18n from '@/i18n';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { useAuditLog, type AuditEvent } from '@/lib/admin';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';

const ICONS: Record<string, IconName> = {
  application: 'clipboard',
  invitation: 'mail',
  club: 'users',
  profile: 'user',
  account: 'user',
  university: 'campus',
  announcement: 'announcements',
  lost_item: 'package',
  report: 'wrench',
  resource_folder: 'folder',
  care: 'sliders',
};

/** The append-only trail of privileged actions, for the owner. Transparency is the point. */
export default function AuditLogGate() {
  return (
    <RoleGate role="owner">
      <AuditLog />
    </RoleGate>
  );
}

function AuditLog() {
  const { t } = useTranslation();
  const log = useAuditLog();
  return (
    <Screen width="reading">
      <AreaHeader title={t('admin.audit.title')} subtitle={t('admin.audit.subtitle')} settingsHref="/admin/settings" />
      <View className="mt-4">
        {log.isPending ? (
          <SkeletonList />
        ) : log.isError ? (
          <Notice tone="danger">{t('admin.errors.load')}</Notice>
        ) : log.data.length === 0 ? (
          <EmptyState icon="scroll">{t('admin.audit.empty')}</EmptyState>
        ) : (
          <Surface>
            {log.data.map((event, index) => (
              <AuditRow key={event.id} event={event} divider={index < log.data.length - 1} />
            ))}
          </Surface>
        )}
      </View>
    </Screen>
  );
}

function AuditRow({ event, divider }: { event: AuditEvent; divider: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const key = `admin.audit.actions.${event.action}`;
  const label = i18n.exists(key) ? t(key as 'admin.audit.title') : event.action;
  const { from, to } = event.details;
  const status = (value: unknown) => tx(t, `campus.report.status.${String(value)}`);
  const subject =
    (event.action === 'report.status_changed' && from && to ? t('admin.audit.statusChange', { from: status(from), to: status(to) }) : undefined) ??
    (event.details.organization as string | undefined) ??
    (event.details.name as string | undefined) ??
    (event.details.title as string | undefined) ??
    (event.details.email as string | undefined) ??
    null;
  const actor = event.actorRole ? t(`roles.${event.actorRole}` as 'roles.admin') : t('admin.audit.system');

  return (
    <View className={cn('flex-row items-start gap-3 px-4 py-3.5', divider && 'border-b border-line')}>
      <View className="h-9 w-9 items-center justify-center rounded-sm bg-surface-2" style={{ borderCurve: 'continuous' }}>
        <Icon name={ICONS[event.action.split('.')[0] ?? ''] ?? 'scroll'} size={18} color={colors['ink-2']} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text variant="body-strong">{label}</Text>
        {subject ? (
          <Text variant="body" tone="ink-2" numberOfLines={1}>
            {subject}
          </Text>
        ) : null}
        <Text variant="caption" tone="ink-3">
          {t('admin.audit.byAt', { actor, time: formatDateTime(event.occurredAt, localeTag) })}
        </Text>
      </View>
    </View>
  );
}
