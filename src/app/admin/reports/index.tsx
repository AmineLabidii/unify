import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaHeader } from '@/components/area/AreaHeader';
import { ReportRow } from '@/components/campus/CampusRows';
import { Screen } from '@/components/layout/Screen';
import { ListRow } from '@/components/ui/ListRow';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Section } from '@/components/ui/Section';
import { Segmented } from '@/components/ui/Segmented';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { useReports, type ReportStatus } from '@/lib/campus';
import { useProfile } from '@/lib/profile';

const TODO: ReportStatus[] = ['open', 'in_progress'];
const DONE: ReportStatus[] = ['resolved', 'closed'];

/** Maintenance reports for the university: what's waiting, and what's done. */
export default function AdminReports() {
  const { t } = useTranslation();
  const router = useRouter();
  const profile = useProfile();
  const [filter, setFilter] = useState<'todo' | 'done'>('todo');
  const reports = useReports(filter === 'todo' ? TODO : DONE);

  return (
    <Screen width="reading" onRefresh={() => reports.refetch()}>
      <AreaHeader
        title={t('admin.reports.title')}
        subtitle={t('admin.reports.subtitle', { university: profile.data?.university.name ?? '' })}
        settingsHref="/admin/settings"
      />
      <View className="mt-4 gap-5">
        <Segmented<'todo' | 'done'>
          label={t('admin.reports.filter')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'todo', label: t('admin.reports.todo') },
            { value: 'done', label: t('admin.reports.done') },
          ]}
        />
        {reports.isPending ? (
          <SkeletonList />
        ) : reports.isError ? (
          <Notice tone="danger">{t('campus.loadError')}</Notice>
        ) : reports.data.length === 0 ? (
          <EmptyState icon="checkCircle">{filter === 'todo' ? t('admin.reports.empty') : t('admin.reports.emptyDone')}</EmptyState>
        ) : (
          <Surface>
            {reports.data.map((report, i) => (
              <ReportRow
                key={report.id}
                report={report}
                divider={i < reports.data.length - 1}
                onPress={() => router.push({ pathname: '/admin/reports/[id]', params: { id: report.id } })}
              />
            ))}
          </Surface>
        )}
        <Section title={t('admin.moderation.title')}>
          <Surface>
            <ListRow
              icon="hand"
              title={t('admin.moderation.lostTitle')}
              subtitle={t('admin.moderation.lostBody')}
              onPress={() => router.push('/admin/reports/lost')}
              divider
            />
            <ListRow
              icon="folder"
              title={t('admin.moderation.foldersTitle')}
              subtitle={t('admin.moderation.foldersBody')}
              onPress={() => router.push('/admin/reports/folders')}
            />
          </Surface>
        </Section>
      </View>
    </Screen>
  );
}
