import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { tx } from '@/i18n/tx';
import { useCreateFolder, type Folder } from '@/lib/study';

export default function NewFolder() {
  const { t } = useTranslation();
  const router = useRouter();
  const create = useCreateFolder();
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [visibility, setVisibility] = useState<Folder['visibility']>('private');

  return (
    <Screen width="form" safeTop={false} keyboard>
      <View className="gap-5 pt-4">
        <TextField label={t('study.resources.name')} hint={t('study.resources.nameHint')} value={name} onChangeText={setName} maxLength={80} />
        <TextField label={t('study.resources.subject')} value={subject} onChangeText={setSubject} maxLength={80} />
        <View className="gap-2">
          <Text variant="label">{t('study.resources.visibility')}</Text>
          <Segmented<Folder['visibility']>
            label={t('study.resources.visibility')}
            value={visibility}
            onChange={setVisibility}
            options={[
              { value: 'private', label: t('study.resources.visibilityPrivate'), icon: 'lock' },
              { value: 'public', label: t('study.resources.visibilityPublic'), shortLabel: t('study.resources.public'), icon: 'users' },
            ]}
          />
          {visibility === 'public' ? (
            <Text variant="caption" tone="ink-2">
              {t('study.resources.visibilityHint')}
            </Text>
          ) : null}
        </View>
        {create.error ? <Notice tone="danger">{tx(t, `study.resources.errors.${create.error.code}`)}</Notice> : null}
        <Button
          label={t('study.resources.create')}
          icon="folder"
          size="lg"
          fullWidth
          loading={create.isPending}
          onPress={() =>
            create.mutate(
              { name: name.trim(), subject: subject.trim() || null, visibility },
              { onSuccess: (id) => router.replace({ pathname: '/study/folder/[id]', params: { id } }) },
            )
          }
        />
      </View>
    </Screen>
  );
}
