import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { flagTone } from '@/components/care/tones';
import { MonthMosaic, MoodLegend } from '@/components/health/MonthMosaic';
import { GLYPHS, levelWord, MEASURE_ICON } from '@/components/health/scales';
import { TrendChart } from '@/components/health/TrendChart';
import { Screen } from '@/components/layout/Screen';
import { useLayout } from '@/components/layout/useLayout';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Section } from '@/components/ui/Section';
import { Spinner } from '@/components/ui/Spinner';
import { Surface } from '@/components/ui/Surface';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import {
  useCancelChat,
  useCareFlag,
  useCloseFlag,
  useSaveNote,
  useTakeFlag,
  useWithdrawOutreach,
  type CareFlag,
  type FlagSummary,
} from '@/lib/care';
import { addDays, fromDay, today as todayDay } from '@/lib/days';
import { formatDate, formatDateTime } from '@/lib/format';
import { MEASURES, type Level, type Measure } from '@/lib/health';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * One case. Who the student is, why they appeared (the counts against the rule), the last four
 * weeks of their own answers, the messages, a private note, and closing the case. Opening it is
 * logged once a day, and the student can see that it was looked at.
 */
export default function CaseScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { wide } = useLayout();
  const flag = useCareFlag(id);

  if (flag.isPending) {
    return (
      <Screen width="reading" safeTop={false}>
        <Spinner className="mt-10" />
      </Screen>
    );
  }
  if (flag.isError) {
    return (
      <Screen width="reading" safeTop={false}>
        <Notice tone="info" className="mt-6">
          {tx(t, `care.reach.errors.${flag.error.code === 'flag_not_found' ? 'flag_not_found' : 'unknown'}`)}
        </Notice>
      </Screen>
    );
  }

  const data = flag.data;
  const left = (
    <>
      <Identity flag={data} />
      <Notice tone="info">{t('care.case.notDiagnosis')}</Notice>
      {data.summary ? <WhyShared summary={data.summary} raisedAt={data.raisedAt} /> : null}
      <FourWeeks flag={data} />
    </>
  );
  const right = (
    <>
      <Actions flag={data} />
      <Messages flag={data} />
      <Note flag={data} />
      {data.status !== 'closed' ? <CloseCase flag={data} /> : null}
      <History flag={data} />
    </>
  );

  return (
    <Screen width={wide ? 'content' : 'reading'} safeTop={false} keyboard>
      {wide ? (
        <View className="flex-row gap-10 pt-4">
          <View className="flex-[1.2] gap-5">{left}</View>
          <View className="flex-1 gap-5">{right}</View>
        </View>
      ) : (
        <View className="gap-5 pt-4">
          {left}
          {right}
        </View>
      )}
    </Screen>
  );
}

function Identity({ flag }: { flag: CareFlag }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row items-center gap-4">
      <Avatar name={flag.student.name} />
      <View className="flex-1 gap-1">
        <Text variant="heading" accessibilityRole="header">
          {flag.student.name}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Tag label={tx(t, `care.people.status.${flag.status}`)} tone={flagTone[flag.status]} />
          {flag.mine ? <Tag label={t('care.people.mine')} tone="leaf" /> : null}
        </View>
      </View>
      <Button
        label={t('care.case.email')}
        icon="mail"
        variant="outline"
        accessibilityHint={flag.student.email}
        onPress={() => Linking.openURL(`mailto:${flag.student.email}`)}
      />
    </View>
  );
}

function ruleCount(summary: FlagSummary, measure: Measure) {
  return measure === 'mood' ? summary.lowMoodDays : measure === 'sleep' ? summary.lowSleepDays : summary.highStressDays;
}

function WhyShared({ summary, raisedAt }: { summary: FlagSummary; raisedAt: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  return (
    <Section title={t('care.case.whySharedTitle')} first>
      <Surface className="gap-3 p-4">
        <Text variant="caption" tone="ink-2">
          {t('care.case.sharedOn', { date: formatDate(raisedAt, localeTag) })}
        </Text>
        {summary.rules.map((rule) => (
          <View key={rule} className="flex-row items-center gap-3">
            <Icon name={MEASURE_ICON[rule]} size={20} color={colors['ink-2']} />
            <Text variant="body-strong" className="flex-1">
              {tx(t, `care.people.rules.${rule}`, { count: ruleCount(summary, rule), days: summary.windowDays })}
            </Text>
          </View>
        ))}
        <View className="gap-2 rounded-md bg-surface-2 p-3" style={{ borderCurve: 'continuous' }}>
          <Text variant="caption" tone="ink-2">
            {t('care.case.average')}
          </Text>
          {MEASURES.map((m) => {
            const avg = summary.average[m];
            return (
              <View key={m} className="flex-row items-center gap-3">
                <Text variant="body" tone="ink-2" className="w-20">
                  {t(`health.measure.${m}`)}
                </Text>
                <Text variant="body-strong" className="flex-1">
                  {avg === null ? '–' : levelWord(t, m, Math.round(avg))}
                </Text>
              </View>
            );
          })}
        </View>
      </Surface>
    </Section>
  );
}

function FourWeeks({ flag }: { flag: CareFlag }) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const { colors } = useTheme();
  const day = todayDay();
  const from = addDays(day, -27);
  const days = Array.from({ length: 28 }, (_, i) => addDays(from, i));
  const byDay = new Map(flag.days.map((c) => [c.day, c]));
  const [selected, setSelected] = useState<string | null>(null);
  const checkin = selected ? byDay.get(selected) : undefined;
  const tick = (d: string, i: number) => (i % 7 === 0 ? String(fromDay(d).getDate()) : null);

  return (
    <Section title={t('care.case.daysTitle')} first>
      <Surface className="gap-4 p-4">
        <Text variant="caption" tone="ink-2">
          {t('care.case.nowSummary', { days: flag.now.windowDays, count: flag.now.checkins })}
        </Text>
        <MonthMosaic days={days} checkins={byDay} today={day} selected={selected} onSelect={setSelected} />
        <MoodLegend />
      </Surface>
      {selected ? (
        <Surface className="gap-2 p-4" accessibilityLiveRegion="polite">
          <Text variant="body-strong">
            {new Intl.DateTimeFormat(localeTag, { weekday: 'long', day: 'numeric', month: 'long' }).format(fromDay(selected))}
          </Text>
          {checkin ? (
            MEASURES.map((m) => (
              <View key={m} className="flex-row items-center gap-3">
                <Icon name={GLYPHS[m][checkin[m]]} size={18} color={colors['ink-2']} />
                <Text variant="body" tone="ink-2" className="w-20">
                  {t(`health.measure.${m}`)}
                </Text>
                <Text variant="body-strong">{levelWord(t, m, checkin[m])}</Text>
              </View>
            ))
          ) : (
            <Text variant="body" tone="ink-2">
              {t('health.trends.noCheckin')}
            </Text>
          )}
        </Surface>
      ) : null}
      {MEASURES.map((m) => (
        <Surface key={m} className="gap-3 p-4">
          <View className="flex-row items-center gap-2">
            <Icon name={MEASURE_ICON[m]} size={18} color={colors['ink-2']} />
            <Text variant="body-strong">{t(`health.measure.${m}`)}</Text>
          </View>
          <TrendChart
            measure={m}
            days={days}
            values={new Map(flag.days.map((c) => [c.day, c[m] as Level]))}
            selected={selected}
            onSelect={setSelected}
            tick={tick}
          />
        </Surface>
      ))}
      <Text variant="caption" tone="ink-2">
        {t('health.trends.higherEasier')}
      </Text>
    </Section>
  );
}

function Actions({ flag }: { flag: CareFlag }) {
  const { t } = useTranslation();
  const router = useRouter();
  const take = useTakeFlag();
  if (flag.status === 'closed') return null;
  const pending = flag.outreach.some((o) => o.status === 'sent');
  return (
    <View className="gap-3">
      {!pending ? (
        <Button
          label={t('care.case.reachOut')}
          icon="send"
          size="lg"
          fullWidth
          onPress={() => router.push({ pathname: '/care/people/reach', params: { flag: flag.id } })}
        />
      ) : null}
      {flag.mine ? (
        <Text variant="caption" tone="ink-2">
          {t('care.case.yours')}
        </Text>
      ) : (
        <View className="gap-1">
          <Button label={t('care.case.take')} variant="secondary" fullWidth loading={take.isPending} onPress={() => take.mutate(flag.id)} />
          <Text variant="caption" tone="ink-2">
            {t('care.case.takeBody')}
          </Text>
        </View>
      )}
    </View>
  );
}

function Messages({ flag }: { flag: CareFlag }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const withdraw = useWithdrawOutreach();
  const cancel = useCancelChat();
  return (
    <Section title={t('care.case.messagesTitle')} first>
      {flag.outreach.length === 0 ? (
        <Text variant="body" tone="ink-2">
          {t('care.case.noMessages')}
        </Text>
      ) : (
        flag.outreach.map((o) => {
          const booked = o.slots.find((s) => s.booked);
          return (
            <Surface key={o.id} className="gap-3 p-4">
              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <Tag
                  label={tx(t, `care.people.outreach.${o.status}`)}
                  tone={o.status === 'booked' ? 'leaf' : o.status === 'sent' ? 'sea' : 'neutral'}
                />
                <Text variant="caption" tone="ink-3">
                  {formatDateTime(o.createdAt, localeTag)}
                </Text>
              </View>
              <Text variant="body">{o.message}</Text>
              <View className="gap-1.5">
                {o.slots.map((s) => (
                  <View key={s.id} className="flex-row items-center gap-2">
                    <Icon
                      name={s.booked ? 'calendarCheck' : s.mode === 'online' ? 'video' : 'pin'}
                      size={16}
                      color={s.booked ? colors['primary-text'] : colors['ink-3']}
                    />
                    <Text variant="caption" tone={s.booked ? 'primary' : 'ink-2'} className="flex-1">
                      {`${formatDateTime(s.startsAt, localeTag)}, ${s.mode === 'online' ? t('health.outreach.online') : t('health.outreach.inPerson')}${s.place ? `, ${s.place}` : ''}`}
                    </Text>
                  </View>
                ))}
              </View>
              {o.reply ? (
                <View className="gap-0.5 rounded-md bg-surface-2 p-3" style={{ borderCurve: 'continuous' }}>
                  <Text variant="micro" tone="ink-2">
                    {t('care.case.theirNote')}
                  </Text>
                  <Text variant="body">{o.reply}</Text>
                </View>
              ) : null}
              {o.status === 'cancelled' && o.cancelledBy ? (
                <Text variant="caption" tone="ink-2">
                  {o.cancelNote
                    ? t('common.labelValue', { label: tx(t, `care.case.cancelledBy.${o.cancelledBy}`), value: o.cancelNote })
                    : tx(t, `care.case.cancelledBy.${o.cancelledBy}`)}
                </Text>
              ) : null}
              {o.status === 'sent' && o.mine ? (
                <Button
                  label={t('care.case.withdraw')}
                  variant="ghost"
                  loading={withdraw.isPending}
                  onPress={() => withdraw.mutate({ flagId: flag.id, outreachId: o.id })}
                />
              ) : null}
              {o.status === 'booked' && booked && o.mine ? (
                <Button
                  label={t('care.case.cancelChat')}
                  variant="ghost"
                  loading={cancel.isPending}
                  onPress={() => cancel.mutate({ flagId: flag.id, outreachId: o.id, note: null })}
                />
              ) : null}
            </Surface>
          );
        })
      )}
    </Section>
  );
}

function Note({ flag }: { flag: CareFlag }) {
  const { t } = useTranslation();
  const save = useSaveNote();
  const [note, setNote] = useState<string | null>(null);
  const value = note ?? flag.note ?? '';
  return (
    <Section title={t('care.case.noteTitle')} first>
      <TextField
        label={t('care.case.noteLabel')}
        hint={t('care.case.noteHint')}
        value={value}
        onChangeText={setNote}
        multiline
        maxLength={4000}
      />
      {save.isSuccess && note === null ? <Notice tone="success">{t('care.case.noteSaved')}</Notice> : null}
      <Button
        label={t('care.case.saveNote')}
        variant="outline"
        icon="note"
        loading={save.isPending}
        disabled={note === null}
        onPress={() => save.mutate({ flagId: flag.id, note: value }, { onSuccess: () => setNote(null) })}
      />
    </Section>
  );
}

function CloseCase({ flag }: { flag: CareFlag }) {
  const { t } = useTranslation();
  const close = useCloseFlag();
  return (
    <Section title={t('care.case.closeTitle')} first>
      <Text variant="body" tone="ink-2">
        {t('care.case.closeBody')}
      </Text>
      <View className="gap-2">
        <Button
          label={t('care.case.closeResolved')}
          variant="outline"
          fullWidth
          loading={close.isPending && close.variables?.reason === 'resolved'}
          onPress={() => close.mutate({ flagId: flag.id, reason: 'resolved', note: null })}
        />
        <Button
          label={t('care.case.closeNoAction')}
          variant="ghost"
          fullWidth
          loading={close.isPending && close.variables?.reason === 'no_action'}
          onPress={() => close.mutate({ flagId: flag.id, reason: 'no_action', note: null })}
        />
      </View>
    </Section>
  );
}

function History({ flag }: { flag: CareFlag }) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  if (!flag.history.length) return null;
  return (
    <Section title={t('care.case.historyTitle')} first>
      <Surface>
        {flag.history.map((h, i) => (
          <View key={`${h.at}-${i}`} className={i < flag.history.length - 1 ? 'gap-0.5 border-b border-line px-4 py-3' : 'gap-0.5 px-4 py-3'}>
            <Text variant="body">{tx(t, `care.case.history.${h.action.replace('.', '_')}`, { name: h.by ?? '' })}</Text>
            <Text variant="caption" tone="ink-2">
              {formatDateTime(h.at, localeTag)}
            </Text>
          </View>
        ))}
      </Surface>
    </Section>
  );
}
