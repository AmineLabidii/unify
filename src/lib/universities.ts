import { useQuery } from '@tanstack/react-query';

import { supabase } from './supabase';

/**
 * Student email domains accepted for self-signup, read from the database
 * (public.list_student_domains). Used for instant feedback on the sign-up form only; the
 * database checks the domain again when the profile is created.
 */
export function useStudentDomains() {
  return useQuery<string[]>({
    queryKey: ['student-domains'],
    queryFn: async () => {
      if (!supabase) return [];
      const { data, error } = await supabase.rpc('list_student_domains');
      if (error) throw error;
      return ((data ?? []) as { domain: string }[]).map((row) => row.domain);
    },
    staleTime: 60 * 60_000,
    retry: 1,
  });
}

/** Same rule as the database: an exact match, or a subdomain of an allowed domain. */
export function domainAllowed(domain: string, allowed: string[]): boolean {
  const d = domain.toLowerCase();
  return allowed.some((a) => d === a || d.endsWith(`.${a}`));
}
