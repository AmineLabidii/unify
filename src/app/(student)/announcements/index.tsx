import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyLine } from '@/components/ui/Section';
import { Segmented } from '@/components/ui/Segmented';

type Stream = 'administration' | 'clubs';

/** Announcements: the administration stream and the club stream (built in milestone 4). */
export default function Announcements() {
  const { t } = useTranslation();
  const [stream, setStream] = useState<Stream>('administration');
  return (
    <Screen width="reading">
      <ScreenHeader title={t('announcements.title')} subtitle={t('announcements.subtitle')} />
      <View className="mt-6 gap-6">
        <Segmented<Stream>
          label={t('announcements.streams.label')}
          value={stream}
          onChange={setStream}
          options={[
            { value: 'administration', label: t('announcements.streams.administration'), icon: 'announcements' },
            { value: 'clubs', label: t('announcements.streams.clubs'), icon: 'users' },
          ]}
        />
        <EmptyLine>
          {stream === 'administration'
            ? t('announcements.emptyAdministration')
            : t('announcements.emptyClubs')}
        </EmptyLine>
      </View>
    </Screen>
  );
}
