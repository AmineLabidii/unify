import type { TFunction } from 'i18next';

/**
 * Translate a key assembled at runtime (an enum value, an error code). Typed `t()` only
 * accepts literal keys; this keeps that safety everywhere else. Unknown keys fall back to
 * i18next's default behaviour (the key itself).
 */
export function tx(t: TFunction, key: string, options?: Record<string, unknown>): string {
  return (t as unknown as (k: string, o?: Record<string, unknown>) => string)(key, options);
}
