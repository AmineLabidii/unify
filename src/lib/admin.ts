import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ApplicationKind } from './applications';
import { env } from './env';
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
  'not_yourself',
  'account_closed',
  'account_not_found',
  'slug_taken',
  'domain_taken',
  'domain_not_found',
  'university_not_found',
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
      if (env.previewRole) return PREVIEW_APPLICATIONS.filter((a) => (filter === 'open') === OPEN.includes(a.status));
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
      if (env.previewRole) {
        const application = PREVIEW_APPLICATIONS.find((a) => a.id === id);
        return application ? { application, invitation: null } : null;
      }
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

/** The owner invites a psychologist straight to the university they pick. */
export function useInvitePsychologist() {
  const queryClient = useQueryClient();
  return useMutation<{ invitationId: string }, AdminError, { email: string; name: string; universityId: string }>({
    mutationFn: async ({ email, name, universityId }) => {
      if (!supabase) throw new AdminError('unknown');
      const { data, error } = await supabase.rpc('invite_psychologist', {
        p_email: email,
        p_name: name,
        p_university: universityId,
      });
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

// Dev preview: one event of each kind the owner meets most, newest first. The administration
// moves reports along; everything else here is the owner's (decision 36).
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const PREVIEW_AUDIT: AuditEvent[] = [
  { id: 6, occurredAt: minutesAgo(12), actorRole: 'owner', action: 'announcement.hidden', targetType: 'announcement', targetId: 'c3', details: { stream: 'club', title: 'Free phones for the first 50 people', reason: 'Not a club event.' } },
  { id: 5, occurredAt: minutesAgo(95), actorRole: 'admin', action: 'report.status_changed', targetType: 'maintenance_report', targetId: 'r2', details: { from: 'open', to: 'in_progress', category: 'plumbing' } },
  { id: 4, occurredAt: minutesAgo(240), actorRole: 'psychologist', action: 'care.thresholds_updated', targetType: 'university', targetId: 'preview', details: {} },
  { id: 3, occurredAt: minutesAgo(60 * 26), actorRole: 'owner', action: 'lost_item.removed', targetType: 'lost_item', targetId: 'l9', details: { title: 'Student card, name visible', reason: 'Shows a student ID number.' } },
  { id: 2, occurredAt: minutesAgo(60 * 50), actorRole: 'owner', action: 'application.approved', targetType: 'account_application', targetId: 'a1', details: { organization: 'Robotics Club' } },
  { id: 1, occurredAt: minutesAgo(60 * 75), actorRole: null, action: 'profile.self_registered', targetType: 'user_profile', targetId: 'u1', details: {} },
];

// Dev preview: what the owner's queue looks like on a normal day.
const OPEN: ApplicationStatus[] = ['pending', 'needs_info'];
const PREVIEW_APPLICATIONS: Application[] = [
  {
    id: 'preview-app-debate', kind: 'club', universityId: 'preview', organizationName: 'Debate Club',
    contactName: 'Nour Ben Salah', contactEmail: 'nour.bensalah@preview.tn', roleTitle: 'President',
    description: 'Weekly debates in Arabic, French and English, open to every student.',
    proof: 'Founding members list and a letter from our faculty sponsor.', proofUrl: null, status: 'pending',
    reviewerNote: null, createdAt: minutesAgo(60 * 20), decidedAt: null,
  },
  {
    id: 'preview-app-affairs', kind: 'admin', universityId: 'preview', organizationName: 'Student affairs office',
    contactName: 'Karim Jaziri', contactEmail: 'karim.jaziri@preview.tn', roleTitle: 'Head of student affairs',
    description: 'We publish exam timetables, room changes and scholarship news for the whole faculty.',
    proof: 'Staff address on the university domain; the director can confirm.', proofUrl: null, status: 'pending',
    reviewerNote: null, createdAt: minutesAgo(60 * 6), decidedAt: null,
  },
  {
    id: 'preview-app-robotics', kind: 'club', universityId: 'preview', organizationName: 'Robotics Club',
    contactName: 'Yasmine Ben Ali', contactEmail: 'robotics@preview.tn', roleTitle: 'President',
    description: 'We build robots and run soldering workshops every week.', proof: null, proofUrl: null,
    status: 'approved', reviewerNote: null, createdAt: minutesAgo(60 * 80), decidedAt: minutesAgo(60 * 50),
  },
];

export function useAuditLog() {
  return useQuery<AuditEvent[]>({
    queryKey: ['audit'],
    queryFn: async () => {
      if (env.previewRole) return PREVIEW_AUDIT;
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

// ─── Accounts (pause, resume, close) ─────────────────────────────────────────

export type AccountRole = 'student' | 'club' | 'admin' | 'psychologist' | 'owner';
export type AccountStatus = 'active' | 'pending' | 'suspended' | 'revoked';

export type Account = {
  id: string;
  role: AccountRole;
  status: AccountStatus;
  email: string;
  realName: string | null;
  createdAt: string;
};

function toAccount(r: Row): Account {
  return {
    id: r.id as string,
    role: r.role as AccountRole,
    status: r.status as AccountStatus,
    email: r.email as string,
    realName: (r.real_name as string | null) ?? null,
    createdAt: r.created_at as string,
  };
}

/** Accounts this admin can see (their university; everything for the owner). */
export function useAccounts(search: string) {
  const term = search.trim();
  return useQuery<Account[]>({
    queryKey: ['accounts', term],
    queryFn: async () => {
      if (!supabase) return [];
      let query = supabase
        .from('user_profiles')
        .select('id, role, status, email, real_name, created_at')
        .order('created_at', { ascending: false })
        .limit(50);
      if (term) {
        const like = `%${term.replace(/[%_,()]/g, '')}%`;
        query = query.or(`email.ilike.${like},real_name.ilike.${like}`);
      }
      const { data, error } = await query;
      if (error) throw toAdminError(error);
      return (data ?? []).map(toAccount);
    },
  });
}

export function useAccount(id: string | undefined) {
  return useQuery<Account | null>({
    queryKey: ['account', id],
    enabled: Boolean(id),
    queryFn: async () => {
      if (!supabase || !id) return null;
      const { data, error } = await supabase
        .from('user_profiles')
        .select('id, role, status, email, real_name, created_at')
        .eq('id', id)
        .maybeSingle();
      if (error) throw toAdminError(error);
      return data ? toAccount(data) : null;
    },
  });
}

export function useSetAccountStatus() {
  const queryClient = useQueryClient();
  return useMutation<void, AdminError, { id: string; status: 'active' | 'suspended' | 'revoked'; reason: string }>({
    mutationFn: async ({ id, status, reason }) => {
      if (!supabase) throw new AdminError('unknown');
      const { error } = await supabase.rpc('set_account_status', {
        p_user_id: id,
        p_status: status,
        p_reason: reason,
      });
      if (error) throw toAdminError(error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['account'] });
      queryClient.invalidateQueries({ queryKey: ['audit'] });
    },
  });
}

// ─── Universities (owner) ────────────────────────────────────────────────────

export type ManagedUniversity = {
  id: string;
  slug: string;
  name: string;
  shortName: string | null;
  domains: { domain: string; kind: 'student' | 'staff' }[];
  admins: number;
  students: number;
};

// Dev preview: counts that show the plural forms (2 is the Arabic dual, 11 takes the singular).
const PREVIEW_UNIVERSITIES: ManagedUniversity[] = [
  {
    id: 'preview',
    slug: 'preview',
    name: 'Preview University',
    shortName: 'Preview',
    domains: [
      { domain: 'example.org', kind: 'student' },
      { domain: 'staff.example.org', kind: 'staff' },
    ],
    admins: 2,
    students: 11,
  },
  { id: 'preview-2', slug: 'preview-2', name: 'Second Preview University', shortName: null, domains: [], admins: 1, students: 0 },
];

export function useManagedUniversities(enabled: boolean) {
  return useQuery<ManagedUniversity[]>({
    queryKey: ['managed-universities'],
    enabled,
    queryFn: async () => {
      if (env.previewRole) return PREVIEW_UNIVERSITIES;
      if (!supabase) return [];
      const { data, error } = await supabase.rpc('list_universities_with_domains');
      if (error) throw toAdminError(error);
      return ((data ?? []) as Row[]).map((u) => ({
        id: u.id as string,
        slug: u.slug as string,
        name: u.name as string,
        shortName: (u.short_name as string | null) ?? null,
        domains: (u.domains as ManagedUniversity['domains']) ?? [],
        admins: Number(u.admins ?? 0),
        students: Number(u.students ?? 0),
      }));
    },
  });
}

function useOwnerMutation<TInput>(run: (input: TInput) => Promise<{ error: { message?: string } | null }>) {
  const queryClient = useQueryClient();
  return useMutation<void, AdminError, TInput>({
    mutationFn: async (input) => {
      if (!supabase) throw new AdminError('unknown');
      const { error } = await run(input);
      if (error) throw toAdminError(error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['managed-universities'] });
      queryClient.invalidateQueries({ queryKey: ['universities'] });
      queryClient.invalidateQueries({ queryKey: ['audit'] });
    },
  });
}

export function useCreateUniversity() {
  return useOwnerMutation<{ slug: string; name: string; shortName: string }>(async (input) =>
    requireClient().rpc('create_university', {
      p_slug: input.slug,
      p_name: input.name,
      p_short_name: input.shortName || null,
    }),
  );
}

export function useAddDomain() {
  return useOwnerMutation<{ universityId: string; domain: string; kind: 'student' | 'staff' }>(async (input) =>
    requireClient().rpc('add_university_domain', {
      p_university_id: input.universityId,
      p_domain: input.domain,
      p_kind: input.kind,
    }),
  );
}

export function useRemoveDomain() {
  return useOwnerMutation<string>(async (domain) =>
    requireClient().rpc('remove_university_domain', { p_domain: domain }),
  );
}

function requireClient() {
  if (!supabase) throw new AdminError('unknown');
  return supabase;
}
