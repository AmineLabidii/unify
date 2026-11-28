import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Section } from '@/components/ui/Section';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { cn } from '@/lib/cn';
import { useCancelBooking, useHealthSharing, useRespondToOutreach, type CareSlot } from '@/lib/health';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * A message from a university psychologist: who they are, what they wrote, and the times they
 * offered. Booking takes one tap; "Not now" is just as easy and just as respected.
 */
export default function OutreachScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const sharing = useHealthSharing();
  const respond = useRespondToOutreach();
  const cancel = useCancelBooking();
  const [slot, setSlot] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelNote, setCancelNote] = useState('');

  const outreach = sharing.data?.outreach.find((o) => o.id === id);
  if (sharing.isPending) {
    return (
      <Screen width="reading" safeTop={false}>
        <ActivityIndicator className="mt-10" />
      </Screen>
    );
  }
  if (!outreach) {
    return (
      <Screen width="reading" safeTop={false}>
        <Notice tone="info" className="mt-6">
          {t('health.outreach.errors.outreach_not_found')}
        </Notice>
      </Screen>
    );
  }

  const error = respond.error ?? cancel.error;
  const booked = outreach.slots.find((s) => s.booked);

  return (
    <Screen width="reading" safeTop={false} keyboard>
      <View className="gap-5 pt-4">
        <View className="flex-row items-center gap-4">
          <Avatar name={outreach.fromName} />
          <View className="flex-1">
            <Text variant="subheading">{outreach.fromName}</Text>
            <Text variant="caption" tone="ink-2">
              {t('health.outreach.role')}
            </Text>
          </View>
        </View>
        <Surface className="p-5">
          <Text variant="body">{outreach.message}</Text>
        </Surface>

        {error ? <Notice tone="danger">{tx(t, `health.outreach.errors.${error.code}`)}</Notice> : null}

        {outreach.status === 'sent' ? (
          <>
            <Section title={t('health.outreach.pick')} first>
              <View className="gap-2.5" accessibilityRole="radiogroup" accessibilityLabel={t('health.outreach.pick')}>
                {outreach.slots.map((s) => (
                  <SlotOption key={s.id} slot={s} selected={slot === s.id} onPress={() => setSlot(s.id)} />
                ))}
              </View>
            </Section>
            <TextField
              label={t('health.outreach.replyLabel')}
              hint={t('health.outreach.replyHint')}
              value={reply}
              onChangeText={setReply}
              multiline
              maxLength={500}
            />
            <View className="gap-3">
              <Button
                label={t('health.outreach.book')}
                size="lg"
                fullWidth
                disabled={!slot}
                loading={respond.isPending && Boolean(slot)}
                onPress={() => respond.mutate({ id: outreach.id, slotId: slot, reply: reply.trim() || null })}
              />
              <Button
                label={t('health.outreach.notNow')}
                variant="ghost"
                fullWidth
                onPress={() => respond.mutate({ id: outreach.id, slotId: null, reply: reply.trim() || null })}
              />
            </View>
          </>
        ) : null}

        {outreach.status === 'booked' && booked ? (
          <Surface className="gap-4 p-5">
            <View className="flex-row items-center gap-3">
              <Icon name="calendarCheck" size={24} color={colors['primary-text']} weight="duotone" />
              <Text variant="subheading">{t('health.outreach.bookedTitle')}</Text>
            </View>
            <SlotDetails slot={booked} />
            <Text variant="body" tone="ink-2">
              {t('health.outreach.bookedBody', { name: outreach.fromName })}
            </Text>
            {cancelling ? (
              <View className="gap-3">
                <TextField label={t('health.outreach.cancelLabel')} value={cancelNote} onChangeText={setCancelNote} maxLength={500} />
                <View className="flex-row flex-wrap gap-3">
                  <Button
                    label={t('health.outreach.confirmCancel')}
                    variant="danger"
                    loading={cancel.isPending}
                    onPress={() => cancel.mutate({ id: outreach.id, note: cancelNote.trim() || null })}
                  />
                  <Button label={t('common.back')} variant="ghost" onPress={() => setCancelling(false)} />
                </View>
              </View>
            ) : (
              <Button label={t('health.outreach.cancel')} variant="outline" onPress={() => setCancelling(true)} />
            )}
          </Surface>
        ) : null}

        {outreach.status === 'declined' ? (
          <Notice tone="info" title={t('health.outreach.declinedTitle')}>
            {t('health.outreach.declinedBody')}
          </Notice>
        ) : null}
        {outreach.status === 'cancelled' ? (
          <Notice tone="info" title={t('health.outreach.cancelledTitle')}>
            {outreach.cancelNote ?? t('health.outreach.declinedBody')}
          </Notice>
        ) : null}
        {outreach.reply && outreach.status !== 'sent' ? (
          <Section title={t('health.outreach.yourNote')} first>
            <Text variant="body" tone="ink-2">
              {outreach.reply}
            </Text>
          </Section>
        ) : null}
      </View>
    </Screen>
  );
}

function useSlotText(slot: CareSlot) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const when = new Intl.DateTimeFormat(localeTag, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(slot.startsAt));
  const where = slot.mode === 'online' ? t('health.outreach.online') : t('health.outreach.inPerson');
  const length = t('health.outreach.minutes', { count: slot.minutes });
  return { when, where: slot.place ? `${where}, ${slot.place}` : where, length };
}

function SlotDetails({ slot }: { slot: CareSlot }) {
  const { colors } = useTheme();
  const { when, where, length } = useSlotText(slot);
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-3">
        <Icon name="clock" size={20} color={colors['ink-2']} />
        <Text variant="body-strong" className="flex-1">
          {when}
        </Text>
      </View>
      <View className="flex-row items-center gap-3">
        <Icon name={slot.mode === 'online' ? 'video' : 'pin'} size={20} color={colors['ink-2']} />
        <Text variant="body" tone="ink-2" className="flex-1">
          {`${where} (${length})`}
        </Text>
      </View>
    </View>
  );
}

function SlotOption({ slot, selected, onPress }: { slot: CareSlot; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const { when, where, length } = useSlotText(slot);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${when}, ${where}, ${length}`}
      onPress={onPress}
      className={cn(
        'flex-row items-center gap-3 rounded-lg border-[1.5px] p-4',
        selected ? 'border-primary bg-primary-soft' : 'border-line bg-surface active:bg-surface-2',
      )}
      style={{ borderCurve: 'continuous' }}
    >
      <Icon name={slot.mode === 'online' ? 'video' : 'pin'} size={22} color={colors['ink-2']} />
      <View className="flex-1 gap-0.5">
        <Text variant="body-strong">{when}</Text>
        <Text variant="caption" tone="ink-2">
          {`${where} (${length})`}
        </Text>
      </View>
      <View
        className={cn('h-6 w-6 items-center justify-center rounded-full border-2', selected ? 'border-primary bg-primary' : 'border-outline')}
      >
        {selected ? <Icon name="check" size={14} color={colors['on-primary']} weight="bold" /> : null}
      </View>
    </Pressable>
  );
}
