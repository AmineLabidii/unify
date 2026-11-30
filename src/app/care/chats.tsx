import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaHeader } from '@/components/area/AreaHeader';
import { Screen } from '@/components/layout/Screen';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { PressableScale } from '@/components/ui/PressableScale';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { useCareAppointments, type Appointment } from '@/lib/care';
import { clock } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';

/** Chats students booked from the psychologist's messages, soonest first. */
export default function Chats() {
  const { t } = useTranslation();
  const appointments = useCareAppointments();

  return (
    <Screen width="reading" onRefresh={() => appointments.refetch()}>
      <AreaHeader title={t('care.chats.title')} subtitle={t('care.chats.subtitle')} settingsHref="/care/settings" />
      <View className="mt-4 gap-5">
        {appointments.isPending ? (
          <SkeletonList />
        ) : appointments.isError ? (
          <Notice tone="danger">{t('care.loadError')}</Notice>
        ) : appointments.data.length === 0 ? (
          <EmptyState icon="calendar">{t('care.chats.empty')}</EmptyState>
        ) : (
          <Surface>
            {appointments.data.map((a, i) => (
              <ChatRow key={`${a.outreachId}-${a.startsAt}`} appointment={a} divider={i < appointments.data.length - 1} />
            ))}
          </Surface>
        )}
      </View>
    </Screen>
  );
}

function ChatRow({ appointment: a, divider }: { appointment: Appointment; divider: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const when = new Intl.DateTimeFormat(localeTag, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...clock,
  }).format(new Date(a.startsAt));
  const where = [a.mode === 'online' ? t('health.outreach.online') : t('health.outreach.inPerson'), a.place].filter(Boolean).join(t('common.listSeparator'));

  return (
    <PressableScale
      scaleTo={0.99}
      accessibilityRole="button"
      accessibilityHint={t('care.chats.openCase')}
      onPress={() => router.push({ pathname: '/care/people/[id]', params: { id: a.flagId } })}
      className={divider ? 'flex-row items-start gap-3 border-b border-line p-4 hover:bg-surface-2/60 active:bg-surface-2' : 'flex-row items-start gap-3 p-4 hover:bg-surface-2/60 active:bg-surface-2'}
    >
      <Avatar name={a.name} />
      <View className="flex-1 gap-1">
        <Text variant="body-strong">{a.name}</Text>
        <View className="flex-row items-center gap-1.5">
          <Icon name="clock" size={16} color={colors['ink-2']} />
          <Text variant="caption" tone="ink-2" className="flex-1">
            {`${when} (${t('health.outreach.minutes', { count: a.minutes })})`}
          </Text>
        </View>
        <View className="flex-row items-center gap-1.5">
          <Icon name={a.mode === 'online' ? 'video' : 'pin'} size={16} color={colors['ink-2']} />
          <Text variant="caption" tone="ink-2" className="flex-1">
            {where}
          </Text>
        </View>
        {a.reply ? (
          <Text variant="caption" tone="ink-3">
            {`“${a.reply}”`}
          </Text>
        ) : null}
      </View>
      <View className="pt-2">
        <Icon name="forward" size={18} color={colors['ink-3']} />
      </View>
    </PressableScale>
  );
}
