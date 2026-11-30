import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CheckinFacts } from '@/components/health/CheckinFacts';
import { MonthMosaic, MoodLegend } from '@/components/health/MonthMosaic';
import { OutreachCard } from '@/components/health/OutreachCard';
import { WeekStrip } from '@/components/health/WeekStrip';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { useLayout } from '@/components/layout/useLayout';
import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/ListRow';
import { Notice } from '@/components/ui/Notice';
import { Section } from '@/components/ui/Section';
import { Surface } from '@/components/ui/Surface';
import { addDays, startOfWeek, today as todayDay, weekDays } from '@/lib/days';
import { activeOutreach, useCheckins, useHealthSharing } from '@/lib/health';

/**
 * Health: today's check-in on the green band (the week fills in one tile at a time), any
 * message from the wellbeing team, the last four weeks as a mosaic, and the two doors that
 * matter: sharing (off unless the student turns it on) and "Need to talk?".
 */
export default function Health() {
  const { t } = useTranslation();
  const router = useRouter();
  const { wide } = useLayout();
  const day = todayDay();
  const week = weekDays(day);
  const fourWeeksFrom = addDays(startOfWeek(day), -21);
  const recent = useCheckins(fourWeeksFrom, week[6]!);
  const sharing = useHealthSharing();
  const todays = recent.data?.find((c) => c.day === day);
  const outreach = activeOutreach(sharing.data);
  const byDay = new Map((recent.data ?? []).map((c) => [c.day, c]));
  const mosaicDays = Array.from({ length: 28 }, (_, i) => addDays(fourWeeksFrom, i));

  const band = (
    <WeekStrip
      today={day}
      checkins={recent.data}
      title={todays ? t('health.today.doneTitle') : t('health.today.askTitle')}
      caption={todays ? t('health.today.doneBody') : t('health.today.askBody')}
    >
      {todays ? (
        <View className="gap-4">
          <CheckinFacts checkin={todays} onBand />
          <Button label={t('health.today.change')} variant="band-ghost" fullWidth onPress={() => router.push('/check-in')} />
        </View>
      ) : (
        <Button label={t('health.today.start')} variant="band" size="lg" fullWidth onPress={() => router.push('/check-in')} />
      )}
    </WeekStrip>
  );

  const trends = (
    <Section title={t('health.trends.title')} first={wide}>
      <Surface className="gap-4 p-4">
        <MonthMosaic
          days={mosaicDays}
          checkins={byDay}
          today={day}
          selected={null}
          onSelect={() => router.push('/health/trends')}
        />
        <MoodLegend />
      </Surface>
      <Button label={t('health.trends.link')} variant="ghost" icon="chart" onPress={() => router.push('/health/trends')} />
    </Section>
  );

  const doors = (
    <Section title={t('health.doorsTitle')}>
      <Surface>
        <ListRow
          icon="lock"
          title={t('health.sharing.rowTitle')}
          value={sharing.data ? (sharing.data.sharing ? t('health.sharing.on') : t('health.sharing.off')) : undefined}
          onPress={() => router.push('/health/sharing')}
          divider
        />
        <ListRow
          icon="lifebuoy"
          title={t('health.support.rowTitle')}
          subtitle={t('health.support.rowBody')}
          onPress={() => router.push('/health/support')}
        />
      </Surface>
    </Section>
  );

  return (
    <Screen width={wide ? 'content' : 'reading'} onRefresh={() => Promise.all([recent.refetch(), sharing.refetch()])}>
      <ScreenHeader title={t('health.title')} subtitle={t('health.subtitle')} />
      {recent.isError ? (
        <Notice tone="danger" className="mt-4">
          {t('health.loadError')}
        </Notice>
      ) : null}
      {wide ? (
        <View className="mt-6 flex-row gap-10">
          <View className="flex-[1.3] gap-6">
            {band}
            {outreach ? <OutreachCard outreach={outreach} /> : null}
            {doors}
          </View>
          <View className="flex-1">{trends}</View>
        </View>
      ) : (
        <View className="mt-6 gap-6">
          {band}
          {outreach ? <OutreachCard outreach={outreach} /> : null}
          <View>
            {trends}
            {doors}
          </View>
        </View>
      )}
    </Screen>
  );
}
