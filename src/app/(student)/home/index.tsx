import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { OutreachCard } from '@/components/health/OutreachCard';
import { ReportRow } from '@/components/campus/CampusRows';
import { PostRow } from '@/components/posts/PostRow';
import { WeekStrip } from '@/components/health/WeekStrip';
import { Screen } from '@/components/layout/Screen';
import { useLayout } from '@/components/layout/useLayout';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyLine, Section } from '@/components/ui/Section';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { useSession } from '@/lib/auth';
import { today as todayDay, weekDays } from '@/lib/days';
import { useImportant, useUpcoming, type Post } from '@/lib/announcements';
import { useReports } from '@/lib/campus';
import { activeOutreach, useCheckins, useHealthSharing } from '@/lib/health';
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
  const day = todayDay();
  const week = weekDays(day);
  const checkins = useCheckins(week[0]!, week[6]!);
  const sharing = useHealthSharing();
  const outreach = activeOutreach(sharing.data);
  const checkedIn = Boolean(checkins.data?.some((c) => c.day === day));
  const importantPosts = useImportant();
  const upcomingPosts = useUpcoming(4);
  const myReports = useReports(['open', 'in_progress']);
  const openPost = (post: Post) => router.push({ pathname: '/announcements/[id]', params: { id: post.id } });
  const postList = (posts: Post[]) => (
    <Surface>
      {posts.map((post, i) => (
        <PostRow key={post.id} post={post} divider={i < posts.length - 1} onPress={() => openPost(post)} />
      ))}
    </Surface>
  );
  const name = displayName(profile.data, session.status === 'signed-in' ? session.firstName : null);
  const greeting = t(`greeting.${greetingFor(now.getHours())}`);
  const title = name ? t('greeting.withName', { greeting, name }) : greeting;
  const date = new Intl.DateTimeFormat(localeTag, { weekday: 'long', day: 'numeric', month: 'long' }).format(now);

  const band = (
    <WeekStrip today={day} checkins={checkins.data} title={t('home.week.title')} caption={t('home.week.caption')}>
      {checkedIn ? (
        <Button label={t('home.week.seeHealth')} variant="band-ghost" fullWidth onPress={() => router.push('/health')} />
      ) : (
        <Button label={t('home.week.checkIn')} variant="band" fullWidth onPress={() => router.push('/check-in')} />
      )}
    </WeekStrip>
  );
  const care = outreach ? (
    <View className="mt-6">
      <OutreachCard outreach={outreach} />
    </View>
  ) : null;

  const important = (
    <Section title={t('home.important.title')}>
      {importantPosts.data?.length ? (
        postList(importantPosts.data.slice(0, 3))
      ) : (
        <EmptyLine icon="checkCircle">{t('home.important.empty')}</EmptyLine>
      )}
    </Section>
  );
  const upcoming = (
    <Section title={t('home.upcoming.title')} first={wide}>
      {upcomingPosts.data?.length ? (
        postList(upcomingPosts.data)
      ) : (
        <EmptyLine icon="calendar">{t('home.upcoming.empty')}</EmptyLine>
      )}
    </Section>
  );
  const reports = (
    <Section title={t('home.reports.title')}>
      {myReports.data?.length ? (
        <Surface>
          {myReports.data.slice(0, 3).map((report, i, all) => (
            <ReportRow
              key={report.id}
              report={report}
              divider={i < all.length - 1}
              onPress={() => router.push({ pathname: '/campus/report/[id]', params: { id: report.id } })}
            />
          ))}
        </Surface>
      ) : (
        <EmptyLine icon="wrench">{t('home.reports.empty')}</EmptyLine>
      )}
    </Section>
  );

  return (
    <Screen
      onRefresh={() =>
        Promise.all([
          checkins.refetch(),
          sharing.refetch(),
          importantPosts.refetch(),
          upcomingPosts.refetch(),
          myReports.refetch(),
        ])
      }
    >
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
            {band}
            {care}
            {important}
          </View>
          <View className="flex-1">
            {upcoming}
            {reports}
          </View>
        </View>
      ) : (
        <>
          {band}
          {care}
          {important}
          {upcoming}
          {reports}
        </>
      )}
    </Screen>
  );
}
