import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import {
  authErrorText,
  useEmailSignUp,
  usePasswordSignIn,
  type AuthResult,
  type VerifyChannel,
} from '@/lib/auth';

/**
 * The second step: a 6-digit code from email (sign-up, new device), from an authenticator
 * app (admins), or a one-time backup code.
 */
export default function VerifyEmail() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ flow?: string; email?: string; channel?: string }>();
  const flow = params.flow === 'sign-in' ? 'sign-in' : 'sign-up';
  const signUp = useEmailSignUp();
  const signIn = usePasswordSignIn();

  const [channel, setChannel] = useState<VerifyChannel>(
    params.channel === 'totp' ? 'totp' : params.channel === 'backup' ? 'backup' : 'email',
  );
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const busy = flow === 'sign-in' ? signIn.busy : signUp.busy;
  const isBackup = channel === 'backup';

  const handle = (result: AuthResult) => {
    if (result.kind === 'error') setError(authErrorText(t, result));
  };

  async function submit() {
    setResent(false);
    if (code.trim().length < 6) {
      setError(authErrorText(t, { code: 'code_required' }));
      return;
    }
    setError(null);
    handle(flow === 'sign-in' ? await signIn.verifyCode(code, channel) : await signUp.verifyCode(code));
    // 'done': the auth layout sees the new session and continues.
  }

  async function resend() {
    setError(null);
    const result = flow === 'sign-in' ? await signIn.resendCode() : await signUp.resendCode();
    if (result.kind === 'error') handle(result);
    else setResent(true);
  }

  const title = channel === 'email' ? t('auth.verify.title') : channel === 'totp' ? t('auth.verify.totpTitle') : t('auth.verify.backupTitle');
  const body =
    channel === 'email'
      ? t('auth.verify.body', { email: params.email ?? '' })
      : channel === 'totp'
        ? t('auth.verify.totpBody')
        : t('auth.verify.backupBody');

  return (
    <AuthScaffold back>
      <View className="gap-6 pt-4">
        <View className="gap-2">
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          <Text variant="body" tone="ink-2">
            {body}
          </Text>
        </View>

        {resent ? <Notice tone="success">{t('auth.verify.resent')}</Notice> : null}

        <TextField
          key={channel}
          label={isBackup ? t('auth.verify.backupLabel') : t('auth.verify.codeLabel')}
          error={error}
          value={code}
          onChangeText={(value) =>
            setCode(isBackup ? value.replace(/\s/g, '').slice(0, 16) : value.replace(/\D/g, '').slice(0, 6))
          }
          keyboardType={isBackup ? 'default' : 'number-pad'}
          autoCapitalize="none"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={isBackup ? 16 : 6}
          returnKeyType="done"
          onSubmitEditing={submit}
          autoFocus
        />

        <Button
          label={channel === 'email' ? t('auth.verify.submit') : t('auth.verify.submitCode')}
          size="lg"
          fullWidth
          loading={busy}
          onPress={submit}
        />

        <View className="gap-1">
          {channel === 'email' ? (
            <Button label={t('auth.verify.resend')} variant="ghost" icon="refresh" onPress={resend} />
          ) : (
            <Button
              label={channel === 'totp' ? t('auth.verify.useBackup') : t('auth.verify.useTotp')}
              variant="ghost"
              icon="key"
              onPress={() => {
                setCode('');
                setError(null);
                setChannel(channel === 'totp' ? 'backup' : 'totp');
              }}
            />
          )}
          <Button
            label={channel === 'email' ? t('auth.verify.changeEmail') : t('auth.verify.backToSignIn')}
            variant="ghost"
            icon={channel === 'email' ? 'mail' : 'back'}
            onPress={() => router.replace(flow === 'sign-in' ? '/sign-in' : '/sign-up')}
          />
        </View>
      </View>
    </AuthScaffold>
  );
}
