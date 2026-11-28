import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { ListRow } from '@/components/ui/ListRow';
import { Surface } from '@/components/ui/Surface';

export default function CareSettings() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <SettingsScreen
      standalone
      extra={
        <Surface>
          <ListRow
            icon="care"
            title={t('care.service.row')}
            subtitle={t('care.service.rowBody')}
            onPress={() => router.push('/care/settings/service')}
          />
        </Surface>
      }
    />
  );
}
