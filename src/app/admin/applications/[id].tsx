import { useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { applicationKindTone, applicationStatusTone, invitationStatusTone } from '@/components/admin/tones';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/ListRow';
import { Notice } from '@/components/ui/Notice';
import { Section } from '@/components/ui/Section';
import { SkeletonDetail } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { useLanguage } from '@/i18n/LanguageProvider';
import {
  AdminError,
  useApplication,
  useReviewApplication,
  useRevokeInvitation,
  useSendInvitation,
} from '@/lib/admin';
import { useUniversityName } from '@/lib/applications';
import { formatDate } from '@/lib/format';
import { tx } from '@/i18n/tx';

type Message = { tone: 'success' | 'info' | 'warning' | 'danger'; text: string };
type Decision = 'approved' | 'needs_info' | 'rejected';

/** One application: everything the applicant said, and the owner's three decisions. */
export default function ApplicationDetail() {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useApplication(id);
  const university = useUniversityName(query.data?.application.universityId);
  const review = useReviewApplication();
  const send = useSendInvitation();
  const revoke = useRevokeInvitation();

  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [pending, setPending] = useState<Decision | null>(null);

  const errorText = (error: unknown) =>
    tx(t, `admin.errors.${error instanceof AdminError ? error.code : 'unknown'}`);

  if (query.isPending) {
    return (
      <Screen width="reading" safeTop={false}>
        <SkeletonDetail />
      </Screen>
    );
  }
  if (query.isError || !query.data) {
    return (
      <Screen width="reading" safeTop={false}>
        <View className="pt-6">
          <Notice tone="danger">
            {query.isError ? t('admin.errors.load') : t('admin.errors.application_not_found')}
          </Notice>
        </View>
      </Screen>
    );
  }

  const { application, invitation } = query.data;
  const open = application.status === 'pending' || application.status === 'needs_info';

  async function sendEmail(invitationId: string, email: string) {
    try {
      await send.mutateAsync(invitationId);
      setMessage({ tone: 'success', text: t('admin.invitation.sent', { email }) });
    } catch (error) {
      setMessage({
        tone: 'warning',
        text: `${errorText(error)} ${t('admin.invitation.fallback', { email })}`,
      });
    }
  }

  async function decide(decision: Decision) {
    setMessage(null);
    if (decision !== 'approved' && !note.trim()) {
      setNoteError(t('admin.errors.note_required'));
      return;
    }
    setNoteError(null);
    setPending(decision);
    try {
      const result = await review.mutateAsync({ id: application.id, decision, note: note.trim() });
      setNote('');
      if (decision === 'approved') {
        setMessage({ tone: 'success', text: t('admin.review.approved', { email: application.contactEmail }) });
        if (result.invitationId) await sendEmail(result.invitationId, application.contactEmail);
      } else {
        setMessage({
          tone: 'info',
          text: decision === 'needs_info' ? t('admin.review.askedInfo') : t('admin.review.declined'),
        });
      }
    } catch (error) {
      setMessage({ tone: 'danger', text: errorText(error) });
    } finally {
      setPending(null);
    }
  }

  return (
    <Screen width="reading" safeTop={false} keyboard>
      <View className="gap-3 pt-4">
        <Text variant="title" accessibilityRole="header">
          {application.organizationName}
        </Text>
        <View className="flex-row flex-wrap items-center gap-2">
          <Tag
            label={tx(t, `admin.applications.kind.${application.kind}`)}
            tone={applicationKindTone[application.kind]}
          />
          <Tag
            label={tx(t, `admin.applications.status.${application.status}`)}
            tone={applicationStatusTone[application.status]}
          />
          <Text variant="caption" tone="ink-2">
            {t('admin.applications.submitted', { date: formatDate(application.createdAt, localeTag) })}
          </Text>
        </View>
      </View>

      {message ? (
        <View className="mt-5">
          <Notice tone={message.tone}>{message.text}</Notice>
        </View>
      ) : null}

      <Section title={t('admin.review.contact')}>
        <Surface>
          <ListRow title={t('admin.review.university')} value={university} divider />
          <ListRow title={t('admin.review.name')} value={application.contactName} divider />
          <ListRow title={t('admin.review.role')} value={application.roleTitle ?? '–'} divider />
          <ListRow
            title={t('admin.review.email')}
            value={application.contactEmail}
            onPress={() => Linking.openURL(`mailto:${application.contactEmail}`)}
          />
        </Surface>
      </Section>

      <Section title={t('admin.review.about')}>
        <Paragraph>{application.description}</Paragraph>
      </Section>

      <Section title={t('admin.review.verification')}>
        <Paragraph>{application.proof ?? t('admin.review.noProof')}</Paragraph>
        {application.proofUrl ? (
          <View className="flex-row">
            <TextLink onPress={() => Linking.openURL(application.proofUrl as string)}>
              {application.proofUrl}
            </TextLink>
          </View>
        ) : null}
      </Section>

      {application.reviewerNote ? (
        <Section title={t('admin.review.noteTitle')}>
          <Paragraph>{application.reviewerNote}</Paragraph>
          {application.decidedAt ? (
            <Text variant="caption" tone="ink-2">
              {t('admin.review.decidedOn', { date: formatDate(application.decidedAt, localeTag) })}
            </Text>
          ) : null}
        </Section>
      ) : null}

      {open && application.kind === 'psychologist' ? (
        <View className="mt-5">
          <Notice tone="warning">{t('admin.review.psychologistWarning')}</Notice>
        </View>
      ) : null}

      {open ? (
        <Section title={t('admin.review.decide')}>
          <TextField
            label={t('admin.review.note')}
            hint={t('admin.review.noteHint')}
            error={noteError}
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={2000}
          />
          <View className="mt-2 gap-3">
            <Button
              label={t('admin.review.approve')}
              icon="check"
              fullWidth
              loading={pending === 'approved'}
              disabled={pending !== null}
              onPress={() => decide('approved')}
            />
            <Button
              label={t('admin.review.askInfo')}
              icon="mail"
              variant="outline"
              fullWidth
              loading={pending === 'needs_info'}
              disabled={pending !== null}
              onPress={() => decide('needs_info')}
            />
            <Button
              label={t('admin.review.decline')}
              icon="close"
              variant="ghost"
              fullWidth
              loading={pending === 'rejected'}
              disabled={pending !== null}
              onPress={() => decide('rejected')}
            />
          </View>
        </Section>
      ) : null}

      {invitation ? (
        <Section title={t('admin.invitation.title')}>
          <Surface className="gap-3 p-4">
            <View className="flex-row flex-wrap items-center gap-2">
              <Tag
                label={tx(t, `admin.invitation.status.${invitation.status}`)}
                tone={invitationStatusTone[invitation.status]}
              />
              <Text variant="body" tone="ink-2">
                {invitation.email}
              </Text>
            </View>
            {invitation.status === 'approved' || invitation.status === 'sent' ? (
              <View className="gap-2">
                <Button
                  label={invitation.status === 'sent' ? t('admin.invitation.resend') : t('admin.invitation.send')}
                  icon="mail"
                  variant="secondary"
                  loading={send.isPending}
                  onPress={() => sendEmail(invitation.id, invitation.email)}
                />
                <Button
                  label={t('admin.invitation.withdraw')}
                  variant="ghost"
                  loading={revoke.isPending}
                  onPress={async () => {
                    try {
                      await revoke.mutateAsync(invitation.id);
                      setMessage({ tone: 'info', text: t('admin.invitation.withdrawn') });
                    } catch (error) {
                      setMessage({ tone: 'danger', text: errorText(error) });
                    }
                  }}
                />
              </View>
            ) : null}
          </Surface>
        </Section>
      ) : null}
    </Screen>
  );
}

function Paragraph({ children }: { children: ReactNode }) {
  return (
    <Text variant="body" tone="ink" selectable>
      {children}
    </Text>
  );
}
