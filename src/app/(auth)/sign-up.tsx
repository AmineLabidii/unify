import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type TextInputInstance } from 'react-native';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { authErrorText, emailDomain, PASSWORD_MIN_LENGTH, useEmailSignUp, validateEmail } from '@/lib/auth';
import { domainAllowed, useStudentDomains } from '@/lib/universities';
import { useTheme } from '@/theme/ThemeProvider';

type Errors = { email?: string; password?: string; form?: string };

export default function SignUp() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const signUp = useEmailSignUp();
  const domains = useStudentDomains();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  async function submit() {
    const emailIssue = validateEmail(email);
    // Instant feedback when the domain list loaded; the database re-checks either way.
    const allowed = domains.data ?? [];
    const domainIssue =
      !emailIssue && allowed.length > 0 && !domainAllowed(emailDomain(email), allowed)
        ? 'domain_not_allowed'
        : null;
    const passwordIssue = !password ? 'password_required' : password.length < PASSWORD_MIN_LENGTH ? 'password_short' : null;

    const next: Errors = {
      email:
        emailIssue || domainIssue
          ? [
              authErrorText(t, { code: (emailIssue ?? domainIssue) as string }),
              domainIssue && allowed.length <= 6
                ? t('auth.signUp.acceptedDomains', { domains: allowed.join(t('common.listSeparator')) })
                : '',
            ]
              .filter(Boolean)
              .join(' ')
          : undefined,
      password: passwordIssue ? authErrorText(t, { code: passwordIssue }) : undefined,
    };
    setErrors(next);
    if (next.email || next.password) return;

    const result = await signUp.start(email, password);
    if (result.kind === 'verify') {
      router.push({ pathname: '/verify-email', params: { flow: 'sign-up', email: email.trim() } });
    } else if (result.kind === 'error') {
      setErrors({ form: authErrorText(t, result) });
    }
  }

  return (
    <AuthScaffold back>
      <View className="gap-6 pt-4">
        <View className="gap-2">
          <Text variant="title" accessibilityRole="header">
            {t('auth.signUp.title')}
          </Text>
          <Text variant="body" tone="ink-2">
            {t('auth.signUp.subtitle')}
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
          hint={t('auth.newPasswordHint')}
          error={errors.password}
          value={password}
          onChangeText={setPassword}
          passwordToggle
          autoComplete="new-password"
          textContentType="newPassword"
          autoCapitalize="none"
          returnKeyType="go"
          onSubmitEditing={submit}
        />

        <View className="flex-row items-start gap-3">
          <View className="pt-0.5">
            <Icon name="shield" size={20} color={colors['primary-text']} weight="duotone" />
          </View>
          <Text variant="caption" tone="ink-2" className="flex-1">
            {t('auth.signUp.privacy')}
          </Text>
        </View>

        <Button label={t('auth.signUp.submit')} size="lg" fullWidth loading={signUp.busy} onPress={submit} />

        <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-1">
          <Text variant="body" tone="ink-2">
            {t('auth.signUp.haveAccount')}
          </Text>
          <TextLink onPress={() => router.replace('/sign-in')}>{t('auth.signUp.signIn')}</TextLink>
        </View>
      </View>
    </AuthScaffold>
  );
}
