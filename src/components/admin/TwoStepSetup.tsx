import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { authErrorText, useSession, useTwoStep } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';

const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, monospace' });

type Stage = 'intro' | 'scan' | 'codes';

/**
 * Admins and the owner protect a whole university, so they turn on two-step sign-in before
 * the console opens: scan a QR code into an authenticator app, confirm one code, keep the
 * backup codes. After that, Clerk asks for a code at every sign-in.
 */
export function TwoStepSetup({ onStart }: { onStart: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const session = useSession();
  const twoStep = useTwoStep();
  const [stage, setStage] = useState<Stage>('intro');
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<string[]>([]);

  async function begin() {
    setBusy(true);
    setError(null);
    onStart();
    const result = await twoStep.start();
    setBusy(false);
    if ('error' in result) {
      setError(authErrorText(t, { code: result.error }));
      return;
    }
    setSetup(result);
    setStage('scan');
  }

  async function confirm() {
    if (code.length < 6) {
      setError(authErrorText(t, { code: 'code_required' }));
      return;
    }
    setBusy(true);
    setError(null);
    const result = await twoStep.confirm(code);
    if (result.kind === 'error') {
      setBusy(false);
      setError(authErrorText(t, result));
      return;
    }
    setCodes(await twoStep.backupCodes());
    setBusy(false);
    setStage('codes');
  }

  const groupedSecret = (setup?.secret ?? '').replace(/(.{4})/g, '$1 ').trim();

  return (
    <Screen width="form" keyboard safeBottom>
      <View className="gap-6 pt-10">
        <View className="gap-2">
          <Text variant="title" accessibilityRole="header">
            {stage === 'codes' ? t('twoStep.codesTitle') : t('twoStep.title')}
          </Text>
          <Text variant="body" tone="ink-2">
            {stage === 'codes' ? t('twoStep.codesBody') : t('twoStep.body')}
          </Text>
        </View>

        {error ? <Notice tone="danger">{error}</Notice> : null}

        {stage === 'intro' ? (
          <>
            <Notice tone="info">{t('twoStep.apps')}</Notice>
            <Button label={t('twoStep.start')} size="lg" fullWidth loading={busy} onPress={begin} />
            <Button label={t('common.signOut')} variant="ghost" fullWidth onPress={() => session.signOut()} />
          </>
        ) : null}

        {stage === 'scan' && setup ? (
          <>
            <Surface className="items-center gap-4 p-5">
              {setup.uri ? (
                <View className="rounded-md bg-white p-3" accessibilityLabel={t('twoStep.qrLabel')} accessible>
                  <QRCode value={setup.uri} size={176} color="#23211D" backgroundColor="#FFFFFF" />
                </View>
              ) : null}
              <Text variant="caption" tone="ink-2" className="text-center">
                {t('twoStep.manual')}
              </Text>
              <Text variant="body-strong" selectable style={{ fontFamily: mono, letterSpacing: 1 }}>
                {groupedSecret}
              </Text>
              {Platform.OS !== 'web' && setup.uri ? (
                <Button
                  label={t('twoStep.openApp')}
                  variant="secondary"
                  onPress={() => Linking.openURL(setup.uri).catch(() => undefined)}
                />
              ) : null}
            </Surface>
            <TextField
              label={t('twoStep.codeLabel')}
              value={code}
              onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={6}
              returnKeyType="done"
              onSubmitEditing={confirm}
            />
            <Button label={t('twoStep.confirm')} size="lg" fullWidth loading={busy} onPress={confirm} />
          </>
        ) : null}

        {stage === 'codes' ? (
          <>
            {codes.length > 0 ? (
              <Surface className="flex-row flex-wrap gap-y-3 p-5">
                {codes.map((backup) => (
                  <Text
                    key={backup}
                    variant="body-strong"
                    selectable
                    className="w-1/2"
                    style={{ fontFamily: mono, letterSpacing: 1, color: colors.ink }}
                  >
                    {backup}
                  </Text>
                ))}
              </Surface>
            ) : (
              <Notice tone="warning">{t('twoStep.noCodes')}</Notice>
            )}
            {/* A fresh sign-in with the code gives a session that passed the second factor, which
                the database can require (app_settings.require_admin_second_factor). */}
            <Text variant="body" tone="ink-2">
              {t('twoStep.signInAgain')}
            </Text>
            <Button label={t('twoStep.doneSignIn')} size="lg" fullWidth onPress={() => session.signOut()} />
          </>
        ) : null}
      </View>
    </Screen>
  );
}
