import type { TagTone } from '@/components/ui/Tag';
import type { ApplicationKind } from '@/lib/applications';
import type { ApplicationStatus, InvitationStatus } from '@/lib/admin';

/** Tag colours for review states. The words always say the state too. */
export const applicationStatusTone: Record<ApplicationStatus, TagTone> = {
  pending: 'leaf',
  needs_info: 'honey',
  approved: 'leaf',
  rejected: 'pomegranate',
};

export const invitationStatusTone: Record<InvitationStatus, TagTone> = {
  approved: 'honey',
  sent: 'sea',
  accepted: 'leaf',
  revoked: 'neutral',
};

export const accountStatusTone: Record<'active' | 'pending' | 'suspended' | 'revoked', TagTone> = {
  active: 'leaf',
  pending: 'honey',
  suspended: 'honey',
  revoked: 'pomegranate',
};

export const applicationKindTone: Record<ApplicationKind, TagTone> = {
  club: 'zhar',
  admin: 'sea',
  psychologist: 'honey',
};
