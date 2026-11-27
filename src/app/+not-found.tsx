import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { MessageScreen } from '@/components/system/MessageScreen';
import { Button } from '@/components/ui/Button';

export default function NotFound() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <MessageScreen
      icon="search"
      title={t('notFound.title')}
      body={t('notFound.body')}
      actions={<Button label={t('notFound.action')} icon="home" onPress={() => router.replace('/')} />}
    />
  );
}
