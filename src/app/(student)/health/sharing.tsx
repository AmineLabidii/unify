import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Section } from '@/components/ui/Section';
import { Spinner } from '@/components/ui/Spinner';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { formatDate, formatDateTime } from '@/lib/format';
import { useDeleteHealthData, useHealthSharing, useSetSharing, type SharingEvent } from '@/lib/health';
import { useProfile } from '@/lib/profile';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Sharing with the wellbeing team: off unless the student turns it on. The brief's sentence is
 * shown exactly, with plain lists of what a psychologist would see and what stays private,
 * the history of everything that happened, and a way to delete every check-in.
 */
export default function Sharing() {
  const { t } = useTranslation();
  const { language, localeTag } = useLanguage();
  const { colors } = useTheme();
  const profile = useProfile();
  const sharing = useHealthSharing();
  const setSharing = useSetSharing();
  const deleteAll = useDeleteHealthData();
  const [name, setName] = useState<string | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (sharing.isPending) {
    return (
      <Screen width="reading" safeTop={false}>
        <Spinner className="mt-10" />
      </Screen>
    );
  }
  if (sharing.isError) {
    return (
      <Screen width="reading" safeTop={false}>
        <Notice tone="danger" className="mt-6">
          {t('health.loadError')}
        </Notice>
      </Screen>
    );
  }

  const data = sharing.data;
  const on = data.sharing;
  const nameValue = name ?? data.name ?? profile.data?.realName ?? '';
  const error = setSharing.error ? tx(t, `health.sharing.errors.${setSharing.error.code}`) : null;

  return (
    <Screen width="reading" safeTop={false} keyboard>
      <View className="gap-5 pt-4">
        <Text variant="body" tone="ink-2">
          {t('health.sharing.intro')}
        </Text>
        <Notice tone={on ? 'success' : 'info'}>
          {on && data.since ? t('health.sharing.onSince', { date: formatDate(data.since, localeTag) }) : t('health.sharing.offNow')}
        </Notice>

        <Surface className="gap-3 p-5">
          <Icon name="care" size={28} weight="duotone" color={colors['primary-text']} />
          <Text variant="subheading" accessibilityRole="text">
            {t('health.sharing.consent')}
          </Text>
        </Surface>

        <Section title={t('health.sharing.whatTitle')} first>
          <Bullets
            icon="eye"
            items={[t('health.sharing.what1'), t('health.sharing.what2'), t('health.sharing.what3')]}
          />
        </Section>
        <Section title={t('health.sharing.neverTitle')} first>
          <Bullets icon="lock" items={[t('health.sharing.never1'), t('health.sharing.never2')]} />
        </Section>

        {on ? (
          confirmOff ? (
            <Surface className="gap-4 p-5">
              <Text variant="body-strong">{t('health.sharing.confirmOffTitle')}</Text>
              <Text variant="body" tone="ink-2">
                {t('health.sharing.confirmOffBody')}
              </Text>
              <View className="flex-row flex-wrap gap-3">
                <Button
                  label={t('health.sharing.turnOff')}
                  loading={setSharing.isPending}
                  onPress={() =>
                    setSharing.mutate({ on: false, locale: language }, { onSuccess: () => setConfirmOff(false) })
                  }
                />
                <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirmOff(false)} />
              </View>
            </Surface>
          ) : (
            <Button label={t('health.sharing.turnOff')} variant="outline" fullWidth onPress={() => setConfirmOff(true)} />
          )
        ) : (
          <View className="gap-4">
            <TextField
              label={t('health.sharing.nameLabel')}
              hint={t('health.sharing.nameHint')}
              value={nameValue}
              onChangeText={setName}
              autoComplete="name"
              textContentType="name"
              autoCapitalize="words"
              error={error}
            />
            <Button
              label={t('health.sharing.turnOn')}
              size="lg"
              fullWidth
              loading={setSharing.isPending}
              onPress={() => setSharing.mutate({ on: true, name: nameValue.trim() || null, locale: language })}
            />
          </View>
        )}

        <Section title={t('health.sharing.historyTitle')}>
          {data.history.length ? (
            <Surface>
              {data.history.map((event, i) => (
                <HistoryRow key={`${event.at}-${i}`} event={event} divider={i < data.history.length - 1} />
              ))}
            </Surface>
          ) : (
            <Text variant="body" tone="ink-2">
              {t('health.sharing.historyEmpty')}
            </Text>
          )}
        </Section>

        <Section title={t('health.sharing.deleteTitle')}>
          <Text variant="body" tone="ink-2">
            {t('health.sharing.deleteBody')}
          </Text>
          {deleteAll.isSuccess ? <Notice tone="success">{t('health.sharing.deleted')}</Notice> : null}
          {confirmDelete ? (
            <View className="flex-row flex-wrap gap-3">
              <Button
                label={t('health.sharing.deleteConfirm')}
                variant="danger"
                icon="trash"
                loading={deleteAll.isPending}
                onPress={() => deleteAll.mutate(undefined, { onSuccess: () => setConfirmDelete(false) })}
              />
              <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirmDelete(false)} />
            </View>
          ) : (
            <Button label={t('health.sharing.deleteTitle')} variant="danger" icon="trash" onPress={() => setConfirmDelete(true)} />
          )}
        </Section>
      </View>
    </Screen>
  );
}

function Bullets({ icon, items }: { icon: IconName; items: string[] }) {
  const { colors } = useTheme();
  return (
    <View className="gap-3">
      {items.map((item) => (
        <View key={item} className="flex-row items-start gap-3">
          <View className="pt-0.5">
            <Icon name={icon} size={20} color={colors['primary-text']} />
          </View>
          <Text variant="body" className="flex-1">
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

function HistoryRow({ event, divider }: { event: SharingEvent; divider: boolean }) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const key = event.action.replace('.', '_');
  const named = (key === 'flag_viewed' || key === 'outreach_sent') && !event.by ? `${key}Anon` : key;
  return (
    <View className={divider ? 'gap-0.5 border-b border-line px-4 py-3' : 'gap-0.5 px-4 py-3'}>
      <Text variant="body">{tx(t, `health.sharing.history.${named}`, { name: event.by })}</Text>
      <Text variant="caption" tone="ink-2">
        {formatDateTime(event.at, localeTag)}
      </Text>
    </View>
  );
}
