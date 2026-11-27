import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { invitationStatusTone } from '@/components/admin/tones';
import { AreaHeader } from '@/components/area/AreaHeader';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { EmptyLine, Section } from '@/components/ui/Section';
import { Surface } from '@/components/ui/Surface';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { AdminError, useInvitations, useSendInvitation, type Invitation } from '@/lib/admin';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { tx } from '@/i18n/tx';
import { useProfile } from '@/lib/profile';

/** Invitations to join this university's staff and club accounts. */
export default function People() {
  const { t } = useTranslation();
  const router = useRouter();
  const profile = useProfile();
  const invitations = useInvitations();
  const [message, setMessage] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);

  return (
    <Screen width="reading">
      <AreaHeader
        title={t('admin.people.title')}
        subtitle={t('admin.people.subtitle', { university: profile.data?.university.name ?? '' })}
        settingsHref="/admin/settings"
      />
      <View className="mt-4">
        <Button label={t('admin.people.invite')} icon="plus" onPress={() => router.push('/admin/people/invite')} />
      </View>

      {message ? (
        <View className="mt-5">
          <Notice tone={message.tone}>{message.text}</Notice>
        </View>
      ) : null}

      <Section title={t('admin.people.invitations')}>
        {invitations.isPending ? (
          <ActivityIndicator />
        ) : invitations.isError ? (
          <Notice tone="danger">{t('admin.errors.load')}</Notice>
        ) : invitations.data.length === 0 ? (
          <EmptyLine icon="mail">{t('admin.people.empty')}</EmptyLine>
        ) : (
          <Surface>
            {invitations.data.map((invitation, index) => (
              <InvitationRow
                key={invitation.id}
                invitation={invitation}
                divider={index < invitations.data.length - 1}
                onMessage={setMessage}
              />
            ))}
          </Surface>
        )}
      </Section>
    </Screen>
  );
}

function InvitationRow({
  invitation,
  divider,
  onMessage,
}: {
  invitation: Invitation;
  divider: boolean;
  onMessage: (message: { tone: 'success' | 'warning'; text: string }) => void;
}) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const send = useSendInvitation();
  const open = invitation.status === 'approved' || invitation.status === 'sent';

  return (
    <View className={cn('gap-2 px-4 py-4', divider && 'border-b border-line')}>
      <View className="flex-row items-start gap-3">
        <View className="flex-1 gap-1">
          <Text variant="body-strong" numberOfLines={1}>
            {invitation.displayName ?? invitation.email}
          </Text>
          <Text variant="caption" tone="ink-2" numberOfLines={1}>
            {invitation.email}
          </Text>
        </View>
        <Text variant="caption" tone="ink-3">
          {formatDate(invitation.createdAt, localeTag)}
        </Text>
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <Tag label={tx(t, `admin.people.role.${invitation.role}`)} tone="neutral" />
        <Tag label={tx(t, `admin.invitation.status.${invitation.status}`)} tone={invitationStatusTone[invitation.status]} />
      </View>
      {open ? (
        <View className="flex-row">
          <Button
            label={invitation.status === 'sent' ? t('admin.invitation.resend') : t('admin.invitation.send')}
            icon="mail"
            variant="ghost"
            loading={send.isPending}
            onPress={async () => {
              try {
                await send.mutateAsync(invitation.id);
                onMessage({ tone: 'success', text: t('admin.invitation.sent', { email: invitation.email }) });
              } catch (error) {
                const code = error instanceof AdminError ? error.code : 'unknown';
                onMessage({
                  tone: 'warning',
                  text: `${tx(t, `admin.errors.${code}`)} ${t('admin.invitation.fallback', { email: invitation.email })}`,
                });
              }
            }}
          />
        </View>
      ) : null}
    </View>
  );
}
