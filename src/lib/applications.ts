import { useMutation, useQuery } from '@tanstack/react-query';

import { env } from './env';
import { supabase } from './supabase';

/**
 * Club, administration and psychologist accounts start as applications. Anyone can apply; an
 * admin of the university (or the owner) reviews. Rules live in public.submit_application().
 */
export type ApplicationKind = 'club' | 'admin' | 'psychologist';

export const APPLICATION_KINDS: ApplicationKind[] = ['club', 'admin', 'psychologist'];

export type University = { id: string; name: string; shortName: string | null };

export type ApplicationInput = {
  kind: ApplicationKind;
  universityId: string;
  organizationName: string;
  contactName: string;
  contactEmail: string;
  roleTitle: string;
  description: string;
  proof: string;
  proofUrl: string;
};

/** Error codes raised by the database, mapped to strings under apply.errors.*. */
export type ApplicationErrorCode =
  | 'staff_email_required'
  | 'credentials_required'
  | 'club_exists'
  | 'duplicate_application'
  | 'too_many_applications'
  | 'invalid_input'
  | 'university_not_found'
  | 'network'
  | 'unknown';

export class ApplicationError extends Error {
  constructor(readonly code: ApplicationErrorCode) {
    super(code);
    this.name = 'ApplicationError';
  }
}

const KNOWN: ApplicationErrorCode[] = [
  'staff_email_required',
  'credentials_required',
  'club_exists',
  'duplicate_application',
  'too_many_applications',
  'invalid_input',
  'university_not_found',
];

function classify(error: { message?: string }): ApplicationErrorCode {
  const message = error.message ?? '';
  const known = KNOWN.find((code) => message.includes(code));
  if (known) return known;
  if (/failed to fetch|network/i.test(message)) return 'network';
  return 'unknown';
}

/** The public university directory, for the application form. */
export function useUniversities() {
  return useQuery<University[]>({
    queryKey: ['universities'],
    queryFn: async () => {
      if (env.previewRole) return [{ id: 'preview', name: 'Preview University', shortName: 'Preview' }];
      if (!supabase) return [];
      const { data, error } = await supabase
        .from('universities')
        .select('id, name, short_name')
        .order('name');
      if (error) throw error;
      return (data ?? []).map((u) => ({ id: u.id, name: u.name, shortName: u.short_name }));
    },
    staleTime: 60 * 60_000,
  });
}

/** A university's short name (or its full name) for labels, from the cached directory. */
export function useUniversityName(id: string | null | undefined): string {
  const universities = useUniversities();
  const university = universities.data?.find((u) => u.id === id);
  return university ? (university.shortName ?? university.name) : '';
}

export function useSubmitApplication() {
  return useMutation<{ id: string }, ApplicationError, ApplicationInput>({
    mutationFn: async (input) => {
      if (env.previewRole) return { id: '00000000-preview' };
      if (!supabase) throw new ApplicationError('unknown');
      const { data, error } = await supabase.rpc('submit_application', {
        p_kind: input.kind,
        p_university_id: input.universityId,
        p_organization_name: input.organizationName,
        p_contact_name: input.contactName,
        p_contact_email: input.contactEmail,
        p_role_title: input.roleTitle,
        p_description: input.description,
        p_proof: input.proof || null,
        p_proof_url: input.proofUrl || null,
      });
      if (error) throw new ApplicationError(classify(error));
      return { id: (data as { id: string }).id };
    },
  });
}

/** Short, readable reference for an application ID. */
export function referenceOf(id: string): string {
  return id.replace(/-/g, '').slice(0, 8).toUpperCase();
}
