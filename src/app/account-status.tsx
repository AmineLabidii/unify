import { Redirect } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { MessageScreen } from '@/components/system/MessageScreen';
import { SplashView } from '@/components/system/SplashView';
import { Button } from '@/components/ui/Button';
import { useSession } from '@/lib/auth';
import { useProfile } from '@/lib/profile';

/** Pending, paused or closed accounts land here with a plain explanation. */
export default function AccountStatus() {
  const { t } = useTranslation();
  const session = useSession();
  const profile = useProfile();

  if (session.status === 'signed-out') return <Redirect href="/welcome" />;
  if (profile.isPending) return <SplashView />;
  if (profile.isError || profile.data.status === 'active') return <Redirect href="/" />;

  const status = profile.data.status; // 'pending' | 'suspended' | 'revoked'
  return (
    <MessageScreen
      icon={status === 'pending' ? 'clipboard' : 'shield'}
      title={t(`status.${status}.title`)}
      body={t(`status.${status}.body`)}
      actions={
        <Button label={t('common.signOut')} icon="signOut" variant="outline" fullWidth onPress={() => session.signOut()} />
      }
    />
  );
}
