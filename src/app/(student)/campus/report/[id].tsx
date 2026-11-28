import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { REPORT_ICON, REPORT_TONE } from '@/components/campus/CampusRows';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Spinner } from '@/components/ui/Spinner';
import { Surface } from '@/components/ui/Surface';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { REPORT_STATUSES, useReport, useWithdrawReport } from '@/lib/campus';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';

/** One report: where it stands (sent, being fixed, fixed) and the administration's note. */
export default function ReportScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();
  const report = useReport(id);
  const withdraw = useWithdrawReport();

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
  const steps = REPORT_STATUSES.filter((s) => s !== 'closed');
  const reached = r.status === 'closed' ? -1 : steps.indexOf(r.status);

  return (
    <Screen width="reading" safeTop={false}>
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

        {r.status === 'closed' ? (
          <Tag label={tx(t, 'campus.report.status.closed')} tone={REPORT_TONE.closed} />
        ) : (
          <View className="flex-row gap-2" accessible accessibilityLabel={tx(t, `campus.report.status.${r.status}`)}>
            {steps.map((s, i) => (
              <View key={s} className="flex-1 gap-1.5">
                <View className={cn('h-2 rounded-full', i <= reached ? 'bg-primary' : 'bg-outline/30')} />
                <Text variant="micro" tone={i === reached ? 'ink' : 'ink-3'}>
                  {tx(t, `campus.report.status.${s}`)}
                </Text>
              </View>
            ))}
          </View>
        )}

        {r.staffNote ? (
          <Surface className="gap-1 p-4">
            <Text variant="caption" tone="ink-2">
              {t('campus.report.staffNote')}
            </Text>
            <Text variant="body">{r.staffNote}</Text>
            <Text variant="caption" tone="ink-3">
              {t('campus.report.updated', { date: formatDate(r.updatedAt, localeTag) })}
            </Text>
          </Surface>
        ) : null}

        {r.status === 'open' ? (
          <Button
            label={t('campus.report.withdraw')}
            variant="ghost"
            icon="trash"
            loading={withdraw.isPending}
            onPress={() => withdraw.mutate(r.id, { onSuccess: () => router.back() })}
          />
        ) : null}
      </View>
    </Screen>
  );
}
