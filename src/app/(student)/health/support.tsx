import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ListRow } from '@/components/ui/ListRow';
import { Section } from '@/components/ui/Section';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { useHealthSharing } from '@/lib/health';
import { useTheme } from '@/theme/ThemeProvider';

/** Tunisian emergency numbers (checked against UK FCDO and French MFA travel pages, 2026). */
const EMERGENCY = [
  { key: 'samu', number: '190' },
  { key: 'police', number: '197' },
] as const;

/**
 * "Need to talk?": help right now first, then the university's own wellbeing service (as the
 * psychologists described it), then a reminder that friends and family count too. Open to
 * every student, whether or not they share their check-ins.
 */
export default function Support() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const sharing = useHealthSharing();
  const service = sharing.data?.service;
  const hasService = Boolean(service && (service.place || service.hours || service.email || service.phone));

  return (
    <Screen width="reading" safeTop={false}>
      <View className="gap-5 pt-4">
        <Text variant="body" tone="ink-2">
          {t('health.support.intro')}
        </Text>

        <Surface className="gap-4 p-5">
          <View className="flex-row items-start gap-3">
            <Icon name="warning" size={22} color={colors.danger} weight="bold" />
            <View className="flex-1 gap-1">
              <Text variant="body-strong" accessibilityRole="header">
                {t('health.support.urgentTitle')}
              </Text>
              <Text variant="body" tone="ink-2">
                {t('health.support.urgentBody')}
              </Text>
            </View>
          </View>
          <View className="gap-2">
            {EMERGENCY.map((line) => (
              <CallRow key={line.key} title={t(`health.support.${line.key}`)} number={line.number} />
            ))}
          </View>
        </Surface>

        <Section title={service?.name || t('health.support.serviceTitle')} first>
          {hasService && service ? (
            <Surface>
              {service.place ? <ListRow icon="pin" title={t('health.support.place')} subtitle={service.place} divider /> : null}
              {service.hours ? <ListRow icon="clock" title={t('health.support.hours')} subtitle={service.hours} divider={Boolean(service.email || service.phone)} /> : null}
              {service.email ? (
                <ListRow
                  icon="mail"
                  title={t('health.support.email')}
                  subtitle={service.email}
                  onPress={() => Linking.openURL(`mailto:${service.email}`)}
                  divider={Boolean(service.phone)}
                />
              ) : null}
              {service.phone ? (
                <ListRow
                  icon="phone"
                  title={t('health.support.phone')}
                  subtitle={service.phone}
                  onPress={() => Linking.openURL(`tel:${service.phone?.replace(/[^0-9+]/g, '')}`)}
                />
              ) : null}
            </Surface>
          ) : (
            <Text variant="body" tone="ink-2">
              {t('health.support.serviceMissing')}
            </Text>
          )}
        </Section>

        <Section title={t('health.support.trustTitle')} first>
          <Text variant="body" tone="ink-2">
            {t('health.support.trustBody')}
          </Text>
        </Section>

        {sharing.data && !sharing.data.sharing ? (
          <Surface className="gap-3 p-5">
            <Text variant="body">{t('health.support.shareHint')}</Text>
            <Button label={t('health.support.shareAction')} variant="secondary" icon="lock" onPress={() => router.push('/health/sharing')} />
          </Surface>
        ) : null}
      </View>
    </Screen>
  );
}

function CallRow({ title, number }: { title: string; number: string }) {
  const { t } = useTranslation();
  return (
    // Wraps the button under the title when both don't fit (narrow phones, long French labels).
    <View className="flex-row flex-wrap items-center gap-3 rounded-md bg-danger-soft p-3" style={{ borderCurve: 'continuous' }}>
      <Text variant="body-strong" style={{ flexGrow: 1, flexBasis: 140 }}>
        {title}
      </Text>
      <Button
        label={t('health.support.call', { number })}
        icon="phone"
        variant="outline"
        onPress={() => Linking.openURL(`tel:${number}`)}
      />
    </View>
  );
}
