import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { WeekStrip } from '@/components/home/WeekStrip';
import { Screen } from '@/components/layout/Screen';
import { useLayout } from '@/components/layout/useLayout';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyLine, Section } from '@/components/ui/Section';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { useSession } from '@/lib/auth';
import { displayName, useProfile } from '@/lib/profile';

type GreetingKey = 'morning' | 'afternoon' | 'evening' | 'night';

function greetingFor(hour: number): GreetingKey {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 23) return 'evening';
  return 'night';
}

/**
 * Home: what matters today, pulled from every section. The week strip is the anchor; the lists
 * below fill in as announcements, events and reports arrive (milestone 4).
 */
export default function Home() {
  const { t } = useTranslation();
  const router = useRouter();
  const { localeTag } = useLanguage();
  const { wide, rail } = useLayout();
  const session = useSession();
  const profile = useProfile();

  const now = new Date();
  const name = displayName(profile.data, session.status === 'signed-in' ? session.firstName : null);
  const greeting = t(`greeting.${greetingFor(now.getHours())}`);
  const title = name ? t('greeting.withName', { greeting, name }) : greeting;
  const date = new Intl.DateTimeFormat(localeTag, { weekday: 'long', day: 'numeric', month: 'long' }).format(now);

  const important = (
    <Section title={t('home.important.title')}>
      <EmptyLine icon="checkCircle">{t('home.important.empty')}</EmptyLine>
    </Section>
  );
  const upcoming = (
    <Section title={t('home.upcoming.title')} first={wide}>
      <EmptyLine icon="calendar">{t('home.upcoming.empty')}</EmptyLine>
    </Section>
  );
  const reports = (
    <Section title={t('home.reports.title')}>
      <EmptyLine icon="wrench">{t('home.reports.empty')}</EmptyLine>
    </Section>
  );

  return (
    <Screen>
      <View className="flex-row items-center gap-4 pb-6 pt-6">
        <View className="flex-1 gap-1">
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          <Text variant="body" tone="ink-2">
            {date}
          </Text>
        </View>
        {rail ? null : (
          <Avatar
            name={profile.data?.realName ?? name}
            onPress={() => router.push('/home/settings')}
            accessibilityLabel={t('home.accountButton')}
          />
        )}
      </View>

      {wide ? (
        <View className="flex-row gap-10">
          <View className="flex-[1.5]">
            <WeekStrip today={now} />
            {important}
          </View>
          <View className="flex-1">
            {upcoming}
            {reports}
          </View>
        </View>
      ) : (
        <>
          <WeekStrip today={now} />
          {important}
          {upcoming}
          {reports}
        </>
      )}
    </Screen>
  );
}
