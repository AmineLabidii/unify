import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Segmented } from '@/components/ui/Segmented';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { tx } from '@/i18n/tx';
import { useCreateGroup, type StudyGroup } from '@/lib/study';

export default function NewGroup() {
  const { t } = useTranslation();
  const router = useRouter();
  const create = useCreateGroup();
  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [meets, setMeets] = useState('');
  const [mode, setMode] = useState<StudyGroup['mode']>('in_person');
  const [capacity, setCapacity] = useState(8);
  const [contact, setContact] = useState('');

  return (
    <Screen width="form" safeTop={false} keyboard>
      <View className="gap-5 pt-4">
        <TextField label={t('study.groups.form.subject')} hint={t('study.groups.form.subjectHint')} value={subject} onChangeText={setSubject} maxLength={80} />
        <TextField label={t('study.groups.form.title')} hint={t('study.groups.form.titleHint')} value={title} onChangeText={setTitle} maxLength={120} />
        <TextField label={t('study.groups.form.description')} value={description} onChangeText={setDescription} multiline maxLength={1000} />
        <TextField label={t('study.groups.form.meets')} hint={t('study.groups.form.meetsHint')} value={meets} onChangeText={setMeets} maxLength={200} />
        <View className="gap-2">
          <Text variant="label">{t('study.groups.form.mode')}</Text>
          <Segmented<StudyGroup['mode']>
            label={t('study.groups.form.mode')}
            value={mode}
            onChange={setMode}
            options={(['in_person', 'online', 'both'] as const).map((m) => ({
              value: m,
              label: tx(t, `study.groups.mode.${m}`),
              shortLabel: m === 'both' ? t('study.groups.bothShort') : undefined,
            }))}
          />
        </View>
        <Stepper
          label={t('study.groups.form.capacity')}
          value={capacity}
          min={2}
          max={50}
          onChange={setCapacity}
          format={(n) => t('study.groups.form.capacityValue', { count: n })}
        />
        <TextField label={t('study.groups.form.contact')} hint={t('study.groups.form.contactHint')} value={contact} onChangeText={setContact} maxLength={300} />
        {create.error ? <Notice tone="danger">{tx(t, `study.groups.errors.${create.error.code}`)}</Notice> : null}
        <Button
          label={t('study.groups.form.create')}
          icon="users"
          size="lg"
          fullWidth
          loading={create.isPending}
          onPress={() =>
            create.mutate(
              {
                subject: subject.trim(),
                title: title.trim(),
                description: description.trim() || null,
                meets: meets.trim() || null,
                mode,
                capacity,
                contact: contact.trim() || null,
              },
              { onSuccess: () => router.back() },
            )
          }
        />
      </View>
    </Screen>
  );
}
