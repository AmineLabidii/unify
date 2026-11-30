import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Section } from '@/components/ui/Section';
import { Segmented } from '@/components/ui/Segmented';
import { SkeletonDetail } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { useCareFlag, useSendOutreach, type NewSlot } from '@/lib/care';
import { cn } from '@/lib/cn';
import { addDays, fromDay, today as todayDay } from '@/lib/days';
import { useProfile } from '@/lib/profile';

type Draft = { day: string; time: string; minutes: number; mode: 'in_person' | 'online'; place: string };

const TIMES = Array.from({ length: 18 }, (_, i) => {
  const minutes = 8 * 60 + 30 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

/** The next Monday-to-Friday day after `day`. */
function nextWeekday(day: string): string {
  let next = addDays(day, 1);
  while ([0, 6].includes(fromDay(next).getDay())) next = addDays(next, 1);
  return next;
}

function startsAt(draft: Draft): Date {
  const date = fromDay(draft.day);
  const [h, m] = draft.time.split(':').map(Number) as [number, number];
  date.setHours(h, m, 0, 0);
  return date;
}

/**
 * Reaching out: a short message and one to three times to talk. The student books one with a
 * tap or says not now. Everything here is written for someone who would never book themselves.
 */
export default function ReachOut() {
  const { t } = useTranslation();
  const router = useRouter();
  const { flag: flagId } = useLocalSearchParams<{ flag: string }>();
  const flag = useCareFlag(flagId);
  const profile = useProfile();
  const send = useSendOutreach();
  const firstDay = nextWeekday(todayDay());
  const [message, setMessage] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([{ day: firstDay, time: '10:00', minutes: 30, mode: 'in_person', place: '' }]);
  const [localError, setLocalError] = useState<string | null>(null);

  if (flag.isPending) {
    return (
      <Screen width="reading" safeTop={false}>
        <SkeletonDetail />
      </Screen>
    );
  }
  if (flag.isError) {
    return (
      <Screen width="reading" safeTop={false}>
        <Notice tone="info" className="mt-6">
          {t('care.reach.errors.flag_not_found')}
        </Notice>
      </Screen>
    );
  }

  const first = flag.data.student.name.split(/\s+/)[0] ?? flag.data.student.name;
  const me = profile.data?.realName ?? '';
  const text = message ?? t('care.reach.messageDefault', { name: first, me });
  const update = (i: number, patch: Partial<Draft>) => setDrafts(drafts.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const error = localError ?? (send.error ? tx(t, `care.reach.errors.${send.error.code}`) : null);

  const submit = () => {
    setLocalError(null);
    if (!text.trim()) return setLocalError(t('care.reach.errors.invalid_input'));
    if (drafts.some((d) => startsAt(d).getTime() < Date.now() + 30 * 60e3)) return setLocalError(t('care.reach.errors.slot_in_past'));
    const slots: NewSlot[] = drafts.map((d) => ({
      startsAt: startsAt(d).toISOString(),
      minutes: d.minutes,
      mode: d.mode,
      place: d.place.trim() || null,
    }));
    send.mutate({ flagId: flag.data.id, message: text.trim(), slots }, { onSuccess: () => router.back() });
  };

  return (
    <Screen width="reading" safeTop={false} keyboard>
      <View className="gap-5 pt-4">
        <Text variant="body" tone="ink-2">
          {t('care.reach.intro')}
        </Text>
        <TextField label={t('care.reach.messageLabel')} value={text} onChangeText={setMessage} multiline maxLength={2000} />
        <Section title={t('care.reach.slotsTitle')} first>
          {drafts.map((draft, i) => (
            <SlotEditor
              key={i}
              index={i}
              draft={draft}
              onChange={(patch) => update(i, patch)}
              onRemove={drafts.length > 1 ? () => setDrafts(drafts.filter((_, j) => j !== i)) : undefined}
            />
          ))}
          {drafts.length < 3 ? (
            <Button
              label={t('care.reach.addSlot')}
              icon="plus"
              variant="ghost"
              onPress={() => setDrafts([...drafts, { ...drafts[drafts.length - 1]!, day: nextWeekday(drafts[drafts.length - 1]!.day) }])}
            />
          ) : null}
        </Section>
        {error ? <Notice tone="danger">{error}</Notice> : null}
        <Button label={t('care.reach.send')} icon="send" size="lg" fullWidth loading={send.isPending} onPress={submit} />
      </View>
    </Screen>
  );
}

function SlotEditor({
  index,
  draft,
  onChange,
  onRemove,
}: {
  index: number;
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
  onRemove?: () => void;
}) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const days = Array.from({ length: 14 }, (_, i) => addDays(todayDay(), i + 1));
  const dayLabel = new Intl.DateTimeFormat(localeTag, { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <Surface className="gap-4 p-4">
      <View className="flex-row items-center justify-between">
        <Text variant="body-strong">{t('care.reach.slot', { n: index + 1 })}</Text>
        {onRemove ? <Button label={t('care.reach.removeSlot')} variant="ghost" onPress={onRemove} /> : null}
      </View>
      <View className="gap-2">
        <Text variant="label">{t('care.reach.date')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {days.map((d) => (
            <Chip key={d} label={dayLabel.format(fromDay(d))} selected={draft.day === d} onPress={() => onChange({ day: d })} />
          ))}
        </ScrollView>
      </View>
      <View className="gap-2">
        <Text variant="label">{t('care.reach.time')}</Text>
        <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel={t('care.reach.time')}>
          {TIMES.map((time) => (
            <Chip key={time} label={time} selected={draft.time === time} onPress={() => onChange({ time })} />
          ))}
        </View>
      </View>
      <Segmented<string>
        label={t('care.reach.length')}
        value={String(draft.minutes)}
        onChange={(v) => onChange({ minutes: Number(v) })}
        options={[30, 45, 60].map((m) => ({ value: String(m), label: t('health.outreach.minutes', { count: m }) }))}
      />
      <Segmented<Draft['mode']>
        label={t('care.reach.mode')}
        value={draft.mode}
        onChange={(mode) => onChange({ mode })}
        options={[
          { value: 'in_person', label: t('health.outreach.inPerson'), icon: 'pin' },
          { value: 'online', label: t('health.outreach.online'), icon: 'video' },
        ]}
      />
      <TextField
        label={t('care.reach.place')}
        hint={t('care.reach.placeHint')}
        value={draft.place}
        onChangeText={(place) => onChange({ place })}
        maxLength={200}
      />
    </Surface>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityLabel={label}
      onPress={onPress}
      className={cn(
        'min-h-11 items-center justify-center rounded-full border-[1.5px] px-3.5',
        selected ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:bg-surface-2/60 active:bg-surface-2',
      )}
    >
      <Text variant="label" tone={selected ? 'on-primary-soft' : 'ink'} style={{ fontVariant: ['tabular-nums'] }}>
        {label}
      </Text>
    </Pressable>
  );
}
