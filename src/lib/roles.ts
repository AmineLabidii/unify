import type { Href } from 'expo-router';

/** Every account has exactly one role. Mirrors the `app_role` enum in Postgres. */
export const ROLES = ['student', 'club', 'admin', 'psychologist', 'owner'] as const;
export type Role = (typeof ROLES)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** Where each role lands after sign-in. Each area's layout also guards its own role. */
export const ROLE_HOME: Record<Role, Href> = {
  student: '/home',
  club: '/club',
  admin: '/admin/applications',
  psychologist: '/care',
  owner: '/admin/applications', // the owner uses the admin console, across all universities
};
