import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { AreaHeader } from '@/components/area/AreaHeader';
import { Screen } from '@/components/layout/Screen';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { PressableScale } from '@/components/ui/PressableScale';
import { EmptyLine } from '@/components/ui/Section';
import { Segmented } from '@/components/ui/Segmented';
import { Surface } from '@/components/ui/Surface';
import { flagTone } from '@/components/care/tones';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { useCareFlags, type CareFlagListItem } from '@/lib/care';
import { formatDate, formatDateTime } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';

/** Students who share their check-ins and met the rule, by name, newest first. */
export default function People() {
  const { t } = useTranslation();
  const [closed, setClosed] = useState(false);
  const flags = useCareFlags(closed);

  return (
    <Screen width="reading">
      <AreaHeader title={t('care.people.title')} subtitle={t('care.people.subtitle')} settingsHref="/care/settings" />
      <View className="mt-4 gap-5">
        <Segmented<'open' | 'closed'>
          label={t('care.people.filter')}
          value={closed ? 'closed' : 'open'}
          onChange={(v) => setClosed(v === 'closed')}
          options={[
            { value: 'open', label: t('care.people.open') },
            { value: 'closed', label: t('care.people.closed') },
          ]}
        />
        {flags.isPending ? (
          <ActivityIndicator className="mt-6" />
        ) : flags.isError ? (
          <Notice tone="danger">{t('care.loadError')}</Notice>
        ) : flags.data.length === 0 ? (
          <EmptyLine icon="checkCircle">{closed ? t('care.people.emptyClosed') : t('care.people.emptyOpen')}</EmptyLine>
        ) : (
          <Surface>
            {flags.data.map((flag, i) => (
              <CaseRow key={flag.id} flag={flag} divider={i < flags.data.length - 1} />
            ))}
          </Surface>
        )}
      </View>
    </Screen>
  );
}

function CaseRow({ flag, divider }: { flag: CareFlagListItem; divider: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const summary = flag.summary;
  const reasons = (summary?.rules ?? []).map((rule) =>
    tx(t, `care.people.rules.${rule}`, {
      count: rule === 'mood' ? summary?.lowMoodDays : rule === 'sleep' ? summary?.lowSleepDays : summary?.highStressDays,
      days: summary?.windowDays,
    }),
  );
  const status = flag.nextChat
    ? t('care.people.nextChat', { time: formatDateTime(flag.nextChat, localeTag) })
    : flag.outreachStatus
      ? tx(t, `care.people.outreach.${flag.outreachStatus}`)
      : null;

  return (
    <PressableScale
      scaleTo={0.99}
      accessibilityRole="button"
      accessibilityLabel={[flag.name, tx(t, `care.people.status.${flag.status}`), ...reasons, status].filter(Boolean).join(', ')}
      onPress={() => router.push({ pathname: '/care/people/[id]', params: { id: flag.id } })}
      className={divider ? 'flex-row items-start gap-3 border-b border-line p-4 active:bg-surface-2' : 'flex-row items-start gap-3 p-4 active:bg-surface-2'}
    >
      <Avatar name={flag.name} />
      <View className="flex-1 gap-1.5">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text variant="body-strong">{flag.name}</Text>
          <Tag label={tx(t, `care.people.status.${flag.status}`)} tone={flagTone[flag.status]} />
          {flag.mine ? <Tag label={t('care.people.mine')} tone="leaf" /> : null}
        </View>
        {reasons.map((reason) => (
          <Text key={reason} variant="caption" tone="ink-2">
            {reason}
          </Text>
        ))}
        <Text variant="caption" tone="ink-3">
          {flag.closedAt
            ? `${t('care.case.closedOn', { date: formatDate(flag.closedAt, localeTag) })}${flag.closeReason ? `. ${tx(t, `care.case.closeReason.${flag.closeReason}`)}` : ''}`
            : t('care.people.raised', { date: formatDate(flag.raisedAt, localeTag) })}
        </Text>
        {status ? (
          <View className="flex-row items-center gap-1.5">
            <Icon name={flag.nextChat ? 'calendarCheck' : 'chat'} size={16} color={colors['primary-text']} />
            <Text variant="caption" tone="primary">
              {status}
            </Text>
          </View>
        ) : null}
      </View>
      <View className="pt-2">
        <Icon name="forward" size={18} color={colors['ink-3']} />
      </View>
    </PressableScale>
  );
}
