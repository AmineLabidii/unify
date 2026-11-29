import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { clock } from '@/lib/format';
import type { Outreach } from '@/lib/health';
import { useTheme } from '@/theme/ThemeProvider';

/** A psychologist reached out, or a chat is booked. Gentle, never an alarm. */
export function OutreachCard({ outreach }: { outreach: Outreach }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const booked = outreach.slots.find((s) => s.booked);
  const when = booked
    ? new Intl.DateTimeFormat(localeTag, { weekday: 'long', day: 'numeric', month: 'long', ...clock }).format(
        new Date(booked.startsAt),
      )
    : null;

  return (
    <Surface className="gap-4 p-5">
      <View className="flex-row items-start gap-4">
        <View className="h-11 w-11 items-center justify-center rounded-md bg-accent-soft" style={{ borderCurve: 'continuous' }}>
          <Icon name={booked ? 'calendarCheck' : 'chat'} size={24} color={colors['on-accent-soft']} weight="duotone" />
        </View>
        <View className="flex-1 gap-1">
          <Text variant="body-strong">
            {booked && when
              ? t('health.outreach.bookedCard', { name: outreach.fromName, time: when })
              : t('health.outreach.cardTitle', { name: outreach.fromName })}
          </Text>
          <Text variant="caption" tone="ink-2">
            {t('health.outreach.cardBody')}
          </Text>
        </View>
      </View>
      <Button
        label={booked ? t('health.outreach.details') : t('health.outreach.open')}
        variant="secondary"
        onPress={() => router.push({ pathname: '/health/outreach/[id]', params: { id: outreach.id } })}
      />
    </Surface>
  );
}
