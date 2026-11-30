import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { authErrorText, PASSWORD_MIN_LENGTH, useInvitationAcceptance } from '@/lib/auth';

/**
 * Where the invitation email lands (club, administration and psychologist accounts). The
 * link carries a one-time ticket, so the email is already verified: the person only sets a
 * password. Their account type comes from the approved invitation (ensure_my_profile).
 */
export default function AcceptInvite() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ __clerk_ticket?: string; __clerk_status?: string }>();
  const ticket = params.__clerk_ticket ?? '';
  const mode = params.__clerk_status === 'sign_in' ? 'sign-in' : 'sign-up';
  const invitation = useInvitationAcceptance();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function finish() {
    if (mode === 'sign-up' && password.length < PASSWORD_MIN_LENGTH) {
      setError(authErrorText(t, { code: 'password_short' }));
      return;
    }
    setError(null);
    const result = await invitation.accept(ticket, password, mode);
    if (result.kind === 'error') setError(authErrorText(t, result));
    else if (result.kind === 'verify') {
      router.push({ pathname: '/verify-email', params: { flow: 'sign-in', channel: result.channel } });
    }
    // 'done': the auth layout sees the session and the gate routes by the new role.
  }

  return (
    <AuthScaffold>
      <View className="gap-6 pt-6">
        <View className="gap-2">
          <Text variant="title" accessibilityRole="header">
            {t('acceptInvite.title')}
          </Text>
          <Text variant="body" tone="ink-2">
            {mode === 'sign-in' ? t('acceptInvite.bodySignIn') : t('acceptInvite.body')}
          </Text>
        </View>

        {!ticket ? (
          <Notice tone="warning">{t('acceptInvite.missing')}</Notice>
        ) : (
          <>
            {error ? <Notice tone="danger">{error}</Notice> : null}
            {mode === 'sign-up' ? (
              <TextField
                label={t('auth.passwordLabel')}
                hint={t('auth.newPasswordHint')}
                value={password}
                onChangeText={setPassword}
                passwordToggle
                autoComplete="new-password"
                textContentType="newPassword"
                autoCapitalize="none"
                returnKeyType="go"
                onSubmitEditing={finish}
              />
            ) : null}
            <Button
              label={mode === 'sign-in' ? t('acceptInvite.continue') : t('acceptInvite.submit')}
              size="lg"
              fullWidth
              loading={invitation.busy}
              onPress={finish}
            />
          </>
        )}
      </View>
    </AuthScaffold>
  );
}
