import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { useFollow, type Club } from '@/lib/announcements';
import { useSession } from '@/lib/auth';
import { offerClubPushAfterFollow } from '@/lib/push';

/** Follow or unfollow a club. Following puts its events first on Home and in "Following". */
export function FollowButton({ club, fullWidth = false }: { club: Pick<Club, 'id' | 'name' | 'following'>; fullWidth?: boolean }) {
  const { t } = useTranslation();
  const session = useSession();
  const follow = useFollow();
  const userId = session.status === 'signed-in' ? session.userId : '';
  return (
    <Button
      label={club.following ? t('announcements.following') : t('announcements.follow')}
      icon={club.following ? 'check' : 'plus'}
      variant={club.following ? 'secondary' : 'primary'}
      fullWidth={fullWidth}
      loading={follow.isPending}
      accessibilityHint={club.following ? t('announcements.unfollow', { club: club.name }) : t('announcements.followClub', { club: club.name })}
      onPress={() =>
        follow.mutate(
          { clubId: club.id, follow: !club.following, userId },
          // The first follow is when notifications start to matter: phones ask then, not at launch.
          { onSuccess: (_, { follow: followed }) => (followed ? offerClubPushAfterFollow() : undefined) },
        )
      }
    />
  );
}
