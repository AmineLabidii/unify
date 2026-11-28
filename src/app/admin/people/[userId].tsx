import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { accountStatusTone } from '@/components/admin/tones';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/ListRow';
import { Notice } from '@/components/ui/Notice';
import { Section } from '@/components/ui/Section';
import { Spinner } from '@/components/ui/Spinner';
import { Surface } from '@/components/ui/Surface';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { AdminError, useAccount, useSetAccountStatus } from '@/lib/admin';
import { formatDate } from '@/lib/format';
import { useProfile } from '@/lib/profile';


type Target = 'active' | 'suspended' | 'revoked';

/** One account: pause, resume or close it, always with a reason that goes in the audit log. */
export default function AccountDetail() {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const me = useProfile();
  const account = useAccount(userId);
  const setStatus = useSetAccountStatus();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);

  if (account.isPending) {
    return (
      <Screen width="reading" safeTop={false}>
        <Spinner className="mt-10" />
      </Screen>
    );
  }
  if (account.isError || !account.data) {
    return (
      <Screen width="reading" safeTop={false}>
        <View className="pt-6">
          <Notice tone="danger">{t('admin.errors.load')}</Notice>
        </View>
      </Screen>
    );
  }

  const target = account.data;
  const isOwnerMe = me.data?.role === 'owner';
  const canManage =
    target.id !== me.data?.id &&
    target.role !== 'owner' &&
    target.status !== 'revoked' &&
    (isOwnerMe || target.role !== 'admin');

  async function change(status: Target) {
    setMessage(null);
    if (!reason.trim()) {
      setReasonError(t('admin.account.reasonRequired'));
      return;
    }
    setReasonError(null);
    try {
      await setStatus.mutateAsync({ id: target.id, status, reason: reason.trim() });
      setReason('');
      setConfirmClose(false);
      setMessage({ tone: 'success', text: tx(t, `admin.account.done.${status}`) });
    } catch (error) {
      setMessage({ tone: 'danger', text: tx(t, `admin.errors.${error instanceof AdminError ? error.code : 'unknown'}`) });
    }
  }

  return (
    <Screen width="reading" safeTop={false} keyboard>
      <View className="gap-3 pt-4">
        <Text variant="title" accessibilityRole="header">
          {target.realName ?? target.email}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Tag label={tx(t, `roles.${target.role}`)} tone="neutral" />
          <Tag label={tx(t, `admin.account.status.${target.status}`)} tone={accountStatusTone[target.status]} />
        </View>
      </View>

      {message ? (
        <View className="mt-5">
          <Notice tone={message.tone}>{message.text}</Notice>
        </View>
      ) : null}

      <Section title={t('admin.account.details')}>
        <Surface>
          <ListRow title={t('settings.email')} value={target.email} divider />
          <ListRow title={t('admin.account.joined')} value={formatDate(target.createdAt, localeTag)} />
        </Surface>
      </Section>

      {canManage ? (
        <Section title={t('admin.account.actions')}>
          <TextField
            label={t('admin.account.reason')}
            hint={t('admin.account.reasonHint')}
            error={reasonError}
            value={reason}
            onChangeText={setReason}
            multiline
            maxLength={500}
          />
          <View className="mt-2 gap-3">
            {target.status === 'active' ? (
              <Button
                label={t('admin.account.pause')}
                icon="pause"
                variant="outline"
                fullWidth
                loading={setStatus.isPending}
                onPress={() => change('suspended')}
              />
            ) : (
              <Button
                label={t('admin.account.resume')}
                icon="refresh"
                fullWidth
                loading={setStatus.isPending}
                onPress={() => change('active')}
              />
            )}
            {confirmClose ? (
              <Notice tone="danger" title={t('admin.account.closeConfirmTitle')}>
                <View className="gap-3">
                  <Text variant="body" tone="danger">
                    {t('admin.account.closeConfirmBody')}
                  </Text>
                  <View className="flex-row flex-wrap gap-3">
                    <Button label={t('admin.account.closeConfirm')} variant="outline" onPress={() => change('revoked')} />
                    <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirmClose(false)} />
                  </View>
                </View>
              </Notice>
            ) : (
              <Button label={t('admin.account.close')} icon="close" variant="ghost" fullWidth onPress={() => setConfirmClose(true)} />
            )}
          </View>
        </Section>
      ) : (
        <View className="mt-8">
          <Notice tone="info">{t('admin.account.noActions')}</Notice>
        </View>
      )}
    </Screen>
  );
}
