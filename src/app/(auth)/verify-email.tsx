import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { authErrorText, useEmailSignUp, usePasswordSignIn, type AuthResult } from '@/lib/auth';

/** Enter the 6-digit code emailed during sign-up (or a new-device check at sign-in). */
export default function VerifyEmail() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ flow?: string; email?: string }>();
  const flow = params.flow === 'sign-in' ? 'sign-in' : 'sign-up';
  const signUp = useEmailSignUp();
  const signIn = usePasswordSignIn();
  const active = flow === 'sign-in' ? signIn : signUp;

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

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
    handle(await active.verifyCode(code));
    // 'done': the auth layout sees the new session and continues.
  }

  async function resend() {
    setError(null);
    const result = await active.resendCode();
    if (result.kind === 'error') handle(result);
    else setResent(true);
  }

  return (
    <AuthScaffold back>
      <View className="gap-6 pt-4">
        <View className="gap-2">
          <Text variant="title" accessibilityRole="header">
            {t('auth.verify.title')}
          </Text>
          <Text variant="body" tone="ink-2">
            {t('auth.verify.body', { email: params.email ?? '' })}
          </Text>
        </View>

        {resent ? <Notice tone="success">{t('auth.verify.resent')}</Notice> : null}

        <TextField
          label={t('auth.verify.codeLabel')}
          error={error}
          value={code}
          onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={6}
          returnKeyType="done"
          onSubmitEditing={submit}
          autoFocus
        />

        <Button label={t('auth.verify.submit')} size="lg" fullWidth loading={active.busy} onPress={submit} />

        <View className="gap-1">
          <Button label={t('auth.verify.resend')} variant="ghost" icon="refresh" onPress={resend} />
          <Button
            label={t('auth.verify.changeEmail')}
            variant="ghost"
            icon="mail"
            onPress={() => router.replace(flow === 'sign-in' ? '/sign-in' : '/sign-up')}
          />
        </View>
      </View>
    </AuthScaffold>
  );
}
