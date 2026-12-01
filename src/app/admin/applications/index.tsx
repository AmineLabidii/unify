import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaHeader } from '@/components/area/AreaHeader';
import { Screen } from '@/components/layout/Screen';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { PressableScale } from '@/components/ui/PressableScale';
import { EmptyState } from '@/components/ui/EmptyState';
import { Segmented } from '@/components/ui/Segmented';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { applicationKindTone, applicationStatusTone } from '@/components/admin/tones';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { useApplications, type Application, type QueueFilter } from '@/lib/admin';
import { useUniversityName } from '@/lib/applications';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { tx } from '@/i18n/tx';
import { useTheme } from '@/theme/ThemeProvider';

/** The owner's review queue: club, administration and psychologist applications, every university. */
export default function ApplicationsQueue() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<QueueFilter>('open');
  const applications = useApplications(filter);

  return (
    <Screen width="reading" onRefresh={() => applications.refetch()}>
      <AreaHeader
        title={t('admin.applications.title')}
        subtitle={t('admin.applications.subtitle')}
        settingsHref="/admin/settings"
      />
      <View className="mt-4 gap-5">
        <Segmented<QueueFilter>
          label={t('admin.applications.title')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'open', label: t('admin.applications.open') },
            { value: 'decided', label: t('admin.applications.decided') },
          ]}
        />
        {applications.isPending ? (
          <SkeletonList />
        ) : applications.isError ? (
          <Notice tone="danger">{t('admin.errors.load')}</Notice>
        ) : applications.data.length === 0 ? (
          <EmptyState icon="checkCircle">
            {filter === 'open' ? t('admin.applications.emptyOpen') : t('admin.applications.emptyDecided')}
          </EmptyState>
        ) : (
          <Surface>
            {applications.data.map((application, index) => (
              <ApplicationRow
                key={application.id}
                application={application}
                divider={index < applications.data.length - 1}
              />
            ))}
          </Surface>
        )}
      </View>
    </Screen>
  );
}

function ApplicationRow({ application, divider }: { application: Application; divider: boolean }) {
  const { t } = useTranslation();
  const university = useUniversityName(application.universityId);
  const router = useRouter();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const kind = tx(t, `admin.applications.kind.${application.kind}`);
  const status = tx(t, `admin.applications.status.${application.status}`);

  return (
    <PressableScale
      accessibilityRole="button"
      onPress={() => router.push(`/admin/applications/${application.id}` as Href)}
      scaleTo={0.99}
      className={cn('flex-row items-center gap-3 px-4 py-4 hover:bg-surface-2/60 active:bg-surface-2', divider && 'border-b border-line')}
    >
      <View className="flex-1 gap-1.5">
        <Text variant="body-strong" numberOfLines={1}>
          {application.organizationName}
        </Text>
        <Text variant="caption" tone="ink-2" numberOfLines={1}>
          {t('admin.applications.byOnAt', {
            name: application.contactName,
            university,
            date: formatDate(application.createdAt, localeTag),
          })}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Tag label={kind} tone={applicationKindTone[application.kind]} />
          <Tag label={status} tone={applicationStatusTone[application.status]} />
        </View>
      </View>
      <Icon name="forward" size={18} color={colors['ink-3']} />
    </PressableScale>
  );
}
