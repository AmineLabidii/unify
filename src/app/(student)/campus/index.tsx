import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LostRow, ReportRow } from '@/components/campus/CampusRows';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Segmented } from '@/components/ui/Segmented';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { useSession } from '@/lib/auth';
import { useLostItems, useLostPhotoUrls, useReports, type LostKind } from '@/lib/campus';

type Section = 'lost' | 'reports';

/** Campus: the lost-and-found board, and your maintenance reports. */
export default function Campus() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: string }>();
  const session = useSession();
  const me = session.status === 'signed-in' ? session.userId : null;
  const [section, setSection] = useState<Section>(params.section === 'reports' ? 'reports' : 'lost');
  const [kind, setKind] = useState<LostKind>('found');
  const items = useLostItems(kind);
  const photos = useLostPhotoUrls(items.data?.map((item) => item.photoPath) ?? []);
  const reports = useReports();

  return (
    <Screen width="reading" onRefresh={() => Promise.all([items.refetch(), reports.refetch()])}>
      <ScreenHeader title={t('campus.title')} subtitle={t('campus.subtitle')} />
      <View className="mt-4 gap-5">
        <Segmented<Section>
          label={t('campus.sections.label')}
          value={section}
          onChange={setSection}
          options={[
            { value: 'lost', label: t('campus.sections.lostFound'), shortLabel: t('campus.sections.lostFoundShort'), icon: 'package' },
            { value: 'reports', label: t('campus.sections.reports'), icon: 'wrench' },
          ]}
        />
        {section === 'lost' ? (
          <>
            <View className="flex-row items-center gap-3">
              <View className="flex-1">
                <Segmented<LostKind>
                  label={t('campus.lost.filter')}
                  value={kind}
                  onChange={setKind}
                  options={[
                    { value: 'found', label: t('campus.lost.found') },
                    { value: 'lost', label: t('campus.lost.lost') },
                  ]}
                />
              </View>
            </View>
            {items.isPending ? (
              <SkeletonList />
            ) : items.isError ? (
              <Notice tone="danger">{t('campus.loadError')}</Notice>
            ) : items.data.length === 0 ? (
              <EmptyState icon={kind === 'found' ? 'package' : 'search'}>
                {kind === 'found' ? t('campus.lost.emptyFound') : t('campus.lost.emptyLost')}
              </EmptyState>
            ) : (
              <Surface>
                {items.data.map((item, i) => (
                  <LostRow
                    key={item.id}
                    item={item}
                    photoUrl={item.photoPath ? photos.data?.[item.photoPath] : undefined}
                    mine={item.reporterId === me}
                    divider={i < items.data.length - 1}
                    onPress={() => router.push({ pathname: '/campus/item/[id]', params: { id: item.id } })}
                  />
                ))}
              </Surface>
            )}
            <Button label={t('campus.lost.post')} icon="plus" variant="secondary" fullWidth onPress={() => router.push('/campus/post')} />
          </>
        ) : (
          <>
            <Button label={t('campus.report.new')} icon="plus" size="lg" fullWidth onPress={() => router.push('/campus/report/new')} />
            {reports.isPending ? (
              <SkeletonList />
            ) : reports.isError ? (
              <Notice tone="danger">{t('campus.loadError')}</Notice>
            ) : reports.data.length === 0 ? (
              <EmptyState icon="wrench">{t('campus.report.empty')}</EmptyState>
            ) : (
              <Surface>
                {reports.data.map((report, i) => (
                  <ReportRow
                    key={report.id}
                    report={report}
                    divider={i < reports.data.length - 1}
                    onPress={() => router.push({ pathname: '/campus/report/[id]', params: { id: report.id } })}
                  />
                ))}
              </Surface>
            )}
          </>
        )}
      </View>
    </Screen>
  );
}
