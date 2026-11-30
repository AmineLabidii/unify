import type { TFunction } from 'i18next';

import i18n from '@/i18n';

import type { AuthResult } from './types';

type ErrorLike = {
  code?: string;
  message?: string;
  longMessage?: string;
  errors?: { code?: string; message?: string; longMessage?: string }[];
};

/** Normalise any provider error into an AuthResult with a stable code. */
export function toAuthError(error: unknown): Extract<AuthResult, { kind: 'error' }> {
  const e = (error ?? {}) as ErrorLike;
  const first = e.errors?.[0];
  const message = first?.longMessage ?? first?.message ?? e.longMessage ?? e.message;
  let code = first?.code ?? e.code ?? 'unknown';
  if (code === 'unknown' && /network|fetch|offline/i.test(message ?? '')) code = 'network';
  return { kind: 'error', code, message };
}

export function authError(code: string): Extract<AuthResult, { kind: 'error' }> {
  return { kind: 'error', code };
}

/** Friendly, translated text for an auth error code, falling back to the provider's message. */
export function authErrorText(t: TFunction, error: { code: string; message?: string }): string {
  const key = `auth.errors.${error.code}`;
  if (i18n.exists(key)) return t(key as 'auth.errors.unknown');
  return error.message ?? t('auth.errors.unknown');
}

/**
 * The shortest password Clerk accepts, as set in the Clerk dashboard (User & authentication →
 * Password). New Clerk apps ask for 15 characters, NIST's minimum for a password used on its own.
 * If you change it there, change it here and in auth.newPasswordHint, auth.errors.password_short
 * and auth.errors.form_password_length_too_short (en, fr, ar).
 */
export const PASSWORD_MIN_LENGTH = 15;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Client-side checks, so people get instant feedback before a network round trip. */
export function validateEmail(email: string): string | null {
  if (!email.trim()) return 'email_required';
  if (!EMAIL.test(email.trim())) return 'email_invalid';
  return null;
}

export function emailDomain(email: string): string {
  return email.trim().toLowerCase().split('@')[1] ?? '';
}
