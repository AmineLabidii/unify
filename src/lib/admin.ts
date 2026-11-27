import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ApplicationKind } from './applications';
import { supabase } from './supabase';

/**
 * Admin and owner data. Every query is filtered by RLS: an admin only ever receives their own
 * university's rows, the owner receives everything. Writes go through security-definer RPCs
 * that check permissions and write the audit trail.
 */

export type ApplicationStatus = 'pending' | 'needs_info' | 'approved' | 'rejected';

export type Application = {
  id: string;
  kind: ApplicationKind;
  universityId: string;
  organizationName: string;
  contactName: string;
  contactEmail: string;
  roleTitle: string | null;
  description: string;
  proof: string | null;
  proofUrl: string | null;
  status: ApplicationStatus;
  reviewerNote: string | null;
  createdAt: string;
  decidedAt: string | null;
};

export type InvitationStatus = 'approved' | 'sent' | 'accepted' | 'revoked';

export type Invitation = {
  id: string;
  applicationId: string | null;
  email: string;
  role: 'club' | 'admin' | 'psychologist' | 'owner';
  displayName: string | null;
  status: InvitationStatus;
  createdAt: string;
  sentAt: string | null;
  acceptedAt: string | null;
};

export type AuditEvent = {
  id: number;
  occurredAt: string;
  actorRole: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: Record<string, unknown>;
};

type Row = Record<string, unknown>;

function toApplication(r: Row): Application {
  return {
    id: r.id as string,
    kind: r.kind as ApplicationKind,
    universityId: r.university_id as string,
    organizationName: r.organization_name as string,
    contactName: r.contact_name as string,
    contactEmail: r.contact_email as string,
    roleTitle: (r.role_title as string | null) ?? null,
    description: r.description as string,
    proof: (r.proof as string | null) ?? null,
    proofUrl: (r.proof_url as string | null) ?? null,
    status: r.status as ApplicationStatus,
    reviewerNote: (r.reviewer_note as string | null) ?? null,
    createdAt: r.created_at as string,
    decidedAt: (r.decided_at as string | null) ?? null,
  };
}

function toInvitation(r: Row): Invitation {
  return {
    id: r.id as string,
    applicationId: (r.application_id as string | null) ?? null,
    email: r.email as string,
    role: r.role as Invitation['role'],
    displayName: (r.display_name as string | null) ?? null,
    status: r.status as InvitationStatus,
    createdAt: r.created_at as string,
    sentAt: (r.sent_at as string | null) ?? null,
    acceptedAt: (r.accepted_at as string | null) ?? null,
  };
}

/** Database error codes raised by the RPCs, mapped to strings under admin.errors.*. */
export class AdminError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'AdminError';
  }
}

const CODES = [
  'not_allowed',
  'already_decided',
  'note_required',
  'invitation_exists',
  'email_has_account',
  'club_exists',
  'invalid_input',
  'invitation_closed',
  'application_not_found',
  'function_unavailable',
  'clerk_rejected',
];

function toAdminError(error: { message?: string; name?: string }): AdminError {
  const message = error.message ?? '';
  const code = CODES.find((c) => message.includes(c));
  if (code) return new AdminError(code);
  if (/failed to fetch|network/i.test(message)) return new AdminError('network');
  return new AdminError('unknown');
}

export type QueueFilter = 'open' | 'decided';

export function useApplications(filter: QueueFilter) {
  return useQuery<Application[]>({
    queryKey: ['applications', filter],
    queryFn: async () => {
      if (!supabase) return [];
      const statuses = filter === 'open' ? ['pending', 'needs_info'] : ['approved', 'rejected'];
      const { data, error } = await supabase
        .from('account_applications')
        .select('*')
        .in('status', statuses)
        .order('created_at', { ascending: filter === 'open' })
        .limit(200);
      if (error) throw toAdminError(error);
      return (data ?? []).map(toApplication);
    },
  });
}

export function useApplication(id: string | undefined) {
  return useQuery<{ application: Application; invitation: Invitation | null } | null>({
    queryKey: ['application', id],
    enabled: Boolean(id),
    queryFn: async () => {
      if (!supabase || !id) return null;
      const { data, error } = await supabase.from('account_applications').select('*').eq('id', id).maybeSingle();
      if (error) throw toAdminError(error);
      if (!data) return null;
      const { data: inv } = await supabase
        .from('account_invitations')
        .select('*')
        .eq('application_id', id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      return { application: toApplication(data), invitation: inv ? toInvitation(inv) : null };
    },
  });
}

export function useReviewApplication() {
  const queryClient = useQueryClient();
  return useMutation<
    { invitationId: string | null },
    AdminError,
    { id: string; decision: 'approved' | 'needs_info' | 'rejected'; note: string }
  >({
    mutationFn: async ({ id, decision, note }) => {
      if (!supabase) throw new AdminError('unknown');
      const { data, error } = await supabase.rpc('review_application', {
        p_id: id,
        p_decision: decision,
        p_note: note || null,
      });
      if (error) throw toAdminError(error);
      return { invitationId: (data as { invitation_id: string | null }).invitation_id };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['application'] });
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
      queryClient.invalidateQueries({ queryKey: ['audit'] });
    },
  });
}

export function useInvitations() {
  return useQuery<Invitation[]>({
    queryKey: ['invitations'],
    queryFn: async () => {
      if (!supabase) return [];
      const { data, error } = await supabase
        .from('account_invitations')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw toAdminError(error);
      return (data ?? []).map(toInvitation);
    },
  });
}

export function useInvitePsychologist() {
  const queryClient = useQueryClient();
  return useMutation<{ invitationId: string }, AdminError, { email: string; name: string }>({
    mutationFn: async ({ email, name }) => {
      if (!supabase) throw new AdminError('unknown');
      const { data, error } = await supabase.rpc('invite_psychologist', { p_email: email, p_name: name });
      if (error) throw toAdminError(error);
      return { invitationId: (data as { invitation_id: string }).invitation_id };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
      queryClient.invalidateQueries({ queryKey: ['audit'] });
    },
  });
}

export function useRevokeInvitation() {
  const queryClient = useQueryClient();
  return useMutation<void, AdminError, string>({
    mutationFn: async (id) => {
      if (!supabase) throw new AdminError('unknown');
      const { error } = await supabase.rpc('revoke_invitation', { p_id: id });
      if (error) throw toAdminError(error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
      queryClient.invalidateQueries({ queryKey: ['application'] });
      queryClient.invalidateQueries({ queryKey: ['audit'] });
    },
  });
}

/**
 * Emails the invitation through the send-invitation Edge Function (it holds the Clerk
 * secret key). If the function isn't deployed yet, the invitation still works: the person can
 * sign up with that email and receives their role.
 */
export function useSendInvitation() {
  const queryClient = useQueryClient();
  return useMutation<void, AdminError, string>({
    mutationFn: async (invitationId) => {
      if (!supabase) throw new AdminError('function_unavailable');
      const { data, error } = await supabase.functions.invoke('send-invitation', {
        body: { invitationId },
      });
      if (error) {
        const context = (error as { context?: Response }).context;
        if (context?.status === 404 || error.name === 'FunctionsFetchError' || error.name === 'FunctionsRelayError') {
          throw new AdminError('function_unavailable');
        }
        // The function answers with { error: code } on purpose; read it from the response.
        const body = context ? await context.json().catch(() => null) : null;
        throw toAdminError({ message: `${(body as { error?: string } | null)?.error ?? ''} ${error.message}` });
      }
      if ((data as { error?: string } | null)?.error) {
        throw toAdminError({ message: (data as { error: string }).error });
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
      queryClient.invalidateQueries({ queryKey: ['application'] });
      queryClient.invalidateQueries({ queryKey: ['audit'] });
    },
  });
}

export function useAuditLog() {
  return useQuery<AuditEvent[]>({
    queryKey: ['audit'],
    queryFn: async () => {
      if (!supabase) return [];
      const { data, error } = await supabase
        .from('audit_events')
        .select('id, occurred_at, actor_role, action, target_type, target_id, details')
        .order('occurred_at', { ascending: false })
        .limit(150);
      if (error) throw toAdminError(error);
      return (data ?? []).map((r) => ({
        id: r.id as number,
        occurredAt: r.occurred_at as string,
        actorRole: (r.actor_role as string | null) ?? null,
        action: r.action as string,
        targetType: (r.target_type as string | null) ?? null,
        targetId: (r.target_id as string | null) ?? null,
        details: (r.details as Record<string, unknown>) ?? {},
      }));
    },
  });
}
