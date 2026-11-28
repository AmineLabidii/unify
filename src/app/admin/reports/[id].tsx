import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { REPORT_ICON } from '@/components/campus/CampusRows';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { ChoiceList } from '@/components/ui/ChoiceList';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Spinner } from '@/components/ui/Spinner';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { REPORT_STATUSES, useReport, useUpdateReportStatus, type ReportStatus } from '@/lib/campus';
import { formatDate } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';

/** An admin moves a report along and leaves a note the reporter can read. */
export default function AdminReport() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();
  const report = useReport(id);
  const update = useUpdateReportStatus();
  const [status, setStatus] = useState<ReportStatus | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (report.isPending) {
    return (
      <Screen width="reading" safeTop={false}>
        <Spinner className="mt-10" />
      </Screen>
    );
  }
  if (!report.data) {
    return (
      <Screen width="reading" safeTop={false}>
        <Notice tone="info" className="mt-6">
          {t('campus.report.notFound')}
        </Notice>
      </Screen>
    );
  }
  const r = report.data;

  return (
    <Screen width="reading" safeTop={false} keyboard>
      <View className="gap-5 pt-4">
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-md bg-surface-2" style={{ borderCurve: 'continuous' }}>
            <Icon name={REPORT_ICON[r.category]} size={24} color={colors['ink-2']} weight="duotone" />
          </View>
          <View className="flex-1 gap-1">
            <Text variant="heading" accessibilityRole="header">
              {r.place}
            </Text>
            <Text variant="caption" tone="ink-2">
              {`${tx(t, `campus.report.categories.${r.category}`)}, ${t('campus.report.sentOn', { date: formatDate(r.createdAt, localeTag) })}`}
            </Text>
          </View>
        </View>
        <Text variant="body">{r.description}</Text>
        <ChoiceList
          label={t('admin.reports.status')}
          value={status ?? r.status}
          onChange={(v) => setStatus(v as ReportStatus)}
          choices={REPORT_STATUSES.map((s) => ({ value: s, label: tx(t, `campus.report.status.${s}`) }))}
        />
        <TextField
          label={t('admin.reports.note')}
          hint={t('admin.reports.noteHint')}
          value={note ?? r.staffNote ?? ''}
          onChangeText={setNote}
          multiline
          maxLength={500}
        />
        {update.error ? <Notice tone="danger">{tx(t, `campus.errors.${update.error.code}`)}</Notice> : null}
        {update.isSuccess && status === null && note === null ? <Notice tone="success">{t('admin.reports.saved')}</Notice> : null}
        <Button
          label={t('admin.reports.save')}
          size="lg"
          fullWidth
          disabled={status === null && note === null}
          loading={update.isPending}
          onPress={() =>
            update.mutate(
              { id: r.id, status: status ?? r.status, note: note?.trim() || null },
              {
                onSuccess: () => {
                  setStatus(null);
                  setNote(null);
                },
              },
            )
          }
        />
      </View>
    </Screen>
  );
}
