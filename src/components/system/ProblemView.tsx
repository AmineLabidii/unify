import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { useSession } from '@/lib/auth';
import { ProfileError } from '@/lib/profile';

import { MessageScreen } from './MessageScreen';

type ProblemViewProps = {
  error: Error;
  onRetry: () => void;
};

/** Explains why the profile couldn't load and what to do: retry, or fix a setup step. */
export function ProblemView({ error, onRetry }: ProblemViewProps) {
  const { t } = useTranslation();
  const session = useSession();
  const code = error instanceof ProfileError ? error.code : 'unknown';

  const copy =
    code === 'network'
      ? { title: t('problems.offlineTitle'), body: t('problems.offlineBody') }
      : code === 'token_rejected'
        ? { title: t('problems.setupTitle'), body: t('problems.tokenRejected') }
        : code === 'email_claim_missing'
          ? { title: t('problems.setupTitle'), body: t('problems.emailClaimMissing') }
          : code === 'schema_missing'
            ? { title: t('problems.setupTitle'), body: t('problems.schemaMissing') }
            : { title: t('problems.unknownTitle'), body: t('problems.unknownBody') };

  return (
    <MessageScreen
      icon={code === 'network' ? 'refresh' : 'wrench'}
      title={copy.title}
      body={copy.body}
      actions={
        <>
          <Button label={t('common.retry')} icon="refresh" onPress={onRetry} fullWidth />
          <Button label={t('common.signOut')} variant="ghost" onPress={() => session.signOut()} fullWidth />
        </>
      }
    />
  );
}
