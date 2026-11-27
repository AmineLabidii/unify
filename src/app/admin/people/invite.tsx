import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { AdminError, useInvitePsychologist, useSendInvitation } from '@/lib/admin';
import { validateEmail } from '@/lib/auth';
import { tx } from '@/i18n/tx';

/** Psychologists are provided by the university, so admins invite them directly. */
export default function InvitePsychologist() {
  const { t } = useTranslation();
  const router = useRouter();
  const invite = useInvitePsychologist();
  const send = useSendInvitation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; form?: string }>({});
  const [warning, setWarning] = useState<string | null>(null);

  async function submit() {
    const next: typeof errors = {};
    if (name.trim().length < 2) next.name = t('apply.errors.required');
    if (validateEmail(email)) next.email = t('apply.errors.email');
    setErrors(next);
    setWarning(null);
    if (next.name || next.email) return;

    const address = email.trim().toLowerCase();
    try {
      const { invitationId } = await invite.mutateAsync({ email: address, name: name.trim() });
      try {
        await send.mutateAsync(invitationId);
        router.back();
      } catch (error) {
        const code = error instanceof AdminError ? error.code : 'unknown';
        setWarning(`${t('admin.invite.created', { email: address })} ${tx(t, `admin.errors.${code}`)} ${t('admin.invitation.fallback', { email: address })}`);
      }
    } catch (error) {
      const code = error instanceof AdminError ? error.code : 'unknown';
      if (code === 'invalid_input') setErrors({ email: t('apply.errors.email') });
      else setErrors({ form: tx(t, `admin.errors.${code}`) });
    }
  }

  return (
    <Screen width="form" safeTop={false} keyboard>
      <View className="gap-6 pt-4">
        <Text variant="body" tone="ink-2">
          {t('admin.invite.intro')}
        </Text>
        {errors.form ? <Notice tone="danger">{errors.form}</Notice> : null}
        {warning ? <Notice tone="warning">{warning}</Notice> : null}
        <TextField
          label={t('admin.invite.name')}
          value={name}
          onChangeText={setName}
          error={errors.name}
          autoCapitalize="words"
          maxLength={120}
        />
        <TextField
          label={t('admin.invite.email')}
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          maxLength={254}
        />
        {warning ? (
          <Button label={t('common.close')} variant="outline" fullWidth onPress={() => router.back()} />
        ) : (
          <Button
            label={t('admin.invite.submit')}
            icon="mail"
            size="lg"
            fullWidth
            loading={invite.isPending || send.isPending}
            onPress={submit}
          />
        )}
      </View>
    </Screen>
  );
}
