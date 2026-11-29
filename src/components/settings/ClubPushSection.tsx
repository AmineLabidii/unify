import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Linking, Platform, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Section } from '@/components/ui/Section';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { Toggle } from '@/components/ui/Toggle';
import { tx } from '@/i18n/tx';
import { PushError, disableClubPush, enableClubPush, getClubPushState, type ClubPushState } from '@/lib/push';

/**
 * Students: club-post notifications for this phone. Off in the phone's settings, it says so and
 * opens them; on the web, it says notifications come with the phone app.
 */
export function ClubPushSection() {
  const { t } = useTranslation();
  const [state, setState] = useState<ClubPushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PushError['code'] | null>(null);

  useEffect(() => {
    const read = () => getClubPushState().then(setState, () => setState('unavailable'));
    read();
    // Back from the phone's settings, the permission may have changed.
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') read();
    });
    return () => subscription.remove();
  }, []);

  const change = async (on: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (on) setState(await enableClubPush());
      else {
        await disableClubPush();
        setState('off');
      }
    } catch (e) {
      setError(e instanceof PushError ? e.code : 'unknown');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title={t('settings.notifications.title')}>
      <Surface className="flex-row items-start gap-4 p-4">
        <View className="flex-1 gap-1">
          <Text variant="body-strong">{t('settings.notifications.clubPosts')}</Text>
          <Text variant="caption" tone="ink-2">
            {t('settings.notifications.clubPostsBody')}
          </Text>
        </View>
        <Toggle
          label={t('settings.notifications.clubPosts')}
          value={state === 'on'}
          onChange={change}
          disabled={busy || state === null || state === 'unavailable' || state === 'blocked'}
        />
      </Surface>
      {state === 'blocked' ? (
        <Notice tone="info">
          <View className="gap-2">
            <Text variant="body">{t('settings.notifications.blocked')}</Text>
            <View className="items-start">
              <Button label={t('settings.notifications.openSettings')} variant="ghost" onPress={() => Linking.openSettings()} />
            </View>
          </View>
        </Notice>
      ) : null}
      {state === 'unavailable' ? (
        <Text variant="caption" tone="ink-2">
          {Platform.OS === 'web' ? t('settings.notifications.webNote') : t('settings.notifications.unavailable')}
        </Text>
      ) : null}
      {error ? <Notice tone="danger">{tx(t, `settings.notifications.errors.${error}`)}</Notice> : null}
    </Section>
  );
}
