import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type TextInputInstance } from 'react-native';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { authErrorText, usePasswordSignIn, validateEmail } from '@/lib/auth';

type Errors = { email?: string; password?: string; form?: string };

export default function SignIn() {
  const { t } = useTranslation();
  const router = useRouter();
  const auth = usePasswordSignIn();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  async function submit() {
    const emailIssue = validateEmail(email);
    const next: Errors = {
      email: emailIssue ? authErrorText(t, { code: emailIssue }) : undefined,
      password: password ? undefined : authErrorText(t, { code: 'password_required' }),
    };
    setErrors(next);
    if (next.email || next.password) return;

    const result = await auth.signIn(email, password);
    if (result.kind === 'verify') {
      router.push({
        pathname: '/verify-email',
        params: { flow: 'sign-in', email: email.trim(), channel: result.channel },
      });
    } else if (result.kind === 'error') {
      setErrors({ form: authErrorText(t, result) });
    }
    // 'done': the auth layout notices the new session and moves on.
  }

  return (
    <AuthScaffold back>
      <View className="gap-6 pt-4">
        <View className="gap-2">
          <Text variant="title" accessibilityRole="header">
            {t('auth.signIn.title')}
          </Text>
          <Text variant="body" tone="ink-2">
            {t('auth.signIn.subtitle')}
          </Text>
        </View>

        {errors.form ? <Notice tone="danger">{errors.form}</Notice> : null}

        <TextField
          label={t('auth.emailLabel')}
          hint={t('auth.emailHint')}
          error={errors.email}
          value={email}
          onChangeText={setEmail}
          autoComplete="email"
          textContentType="username"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          submitBehavior="submit"
        />
        <TextField
          ref={passwordRef}
          label={t('auth.passwordLabel')}
          error={errors.password}
          value={password}
          onChangeText={setPassword}
          passwordToggle
          autoComplete="current-password"
          textContentType="password"
          autoCapitalize="none"
          returnKeyType="go"
          onSubmitEditing={submit}
        />

        <Button label={t('auth.signIn.submit')} size="lg" fullWidth loading={auth.busy} onPress={submit} />

        <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-1">
          <Text variant="body" tone="ink-2">
            {t('auth.signIn.noAccount')}
          </Text>
          <TextLink onPress={() => router.replace('/sign-up')}>{t('auth.signIn.createAccount')}</TextLink>
        </View>
      </View>
    </AuthScaffold>
  );
}
