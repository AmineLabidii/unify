import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { AreaHeader } from '@/components/area/AreaHeader';
import { Screen } from '@/components/layout/Screen';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { PressableScale } from '@/components/ui/PressableScale';
import { EmptyLine } from '@/components/ui/Section';
import { Segmented } from '@/components/ui/Segmented';
import { Surface } from '@/components/ui/Surface';
import { applicationStatusTone } from '@/components/admin/tones';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { useApplications, type Application, type QueueFilter } from '@/lib/admin';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { tx } from '@/i18n/tx';
import { useProfile } from '@/lib/profile';
import { useTheme } from '@/theme/ThemeProvider';

/** The review queue: club and administration applications for this university. */
export default function ApplicationsQueue() {
  const { t } = useTranslation();
  const profile = useProfile();
  const [filter, setFilter] = useState<QueueFilter>('open');
  const applications = useApplications(filter);

  return (
    <Screen width="reading">
      <AreaHeader
        title={t('admin.applications.title')}
        subtitle={profile.data?.university.name}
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
          <ActivityIndicator className="mt-6" />
        ) : applications.isError ? (
          <Notice tone="danger">{t('admin.errors.load')}</Notice>
        ) : applications.data.length === 0 ? (
          <EmptyLine icon="checkCircle">
            {filter === 'open' ? t('admin.applications.emptyOpen') : t('admin.applications.emptyDecided')}
          </EmptyLine>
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
  const router = useRouter();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const kind = tx(t, `admin.applications.kind.${application.kind}`);
  const status = tx(t, `admin.applications.status.${application.status}`);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${application.organizationName}, ${kind}, ${status}`}
      onPress={() => router.push(`/admin/applications/${application.id}` as Href)}
      scaleTo={0.99}
      className={cn('flex-row items-center gap-3 px-4 py-4 active:bg-surface-2', divider && 'border-b border-line')}
    >
      <View className="flex-1 gap-1.5">
        <Text variant="body-strong" numberOfLines={1}>
          {application.organizationName}
        </Text>
        <Text variant="caption" tone="ink-2" numberOfLines={1}>
          {t('admin.applications.byOn', {
            name: application.contactName,
            date: formatDate(application.createdAt, localeTag),
          })}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Tag label={kind} tone={application.kind === 'club' ? 'zhar' : 'sea'} />
          <Tag label={status} tone={applicationStatusTone[application.status]} />
        </View>
      </View>
      <Icon name="forward" size={18} color={colors['ink-3']} />
    </PressableScale>
  );
}
