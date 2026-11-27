import { Redirect } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { MessageScreen } from '@/components/system/MessageScreen';
import { Button } from '@/components/ui/Button';
import { useSession } from '@/lib/auth';

/** Signed in with an email that no university on Unify has allowlisted. */
export default function NotEligible() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status === 'signed-out') return <Redirect href="/welcome" />;
  const email = session.status === 'signed-in' ? (session.email ?? '') : '';

  return (
    <MessageScreen
      icon="mail"
      title={t('status.notEligible.title')}
      body={t('status.notEligible.body', { email })}
      actions={
        <Button
          label={t('status.notEligible.action')}
          icon="signOut"
          fullWidth
          onPress={() => session.signOut()}
        />
      }
    />
  );
}
