/**
 * The app's own auth vocabulary. Screens import only from '@/lib/auth', never from Clerk,
 * so swapping the provider means rewriting one implementation file (clerk.tsx).
 */

export type Session =
  | { status: 'loading'; signOut: () => Promise<void> }
  | { status: 'signed-out'; signOut: () => Promise<void> }
  | {
      status: 'signed-in';
      userId: string;
      email: string | null;
      firstName: string | null;
      signOut: () => Promise<void>;
    };

/** How a code is delivered: by email, from an authenticator app, or a one-time backup code. */
export type VerifyChannel = 'email' | 'totp' | 'backup';

/** Outcome of a sign-in or sign-up step. `code` maps to a string under auth.errors.*. */
export type AuthResult =
  | { kind: 'done' }
  | { kind: 'verify'; channel: VerifyChannel }
  | { kind: 'error'; code: string; message?: string };

export interface PasswordSignIn {
  busy: boolean;
  /** Email + password. Returns `verify` when the provider asks for an emailed code. */
  signIn: (email: string, password: string) => Promise<AuthResult>;
  verifyCode: (code: string, channel?: VerifyChannel) => Promise<AuthResult>;
  resendCode: () => Promise<AuthResult>;
}

/** Accepting an emailed invitation (club, administration, psychologist accounts). */
export interface InvitationAcceptance {
  busy: boolean;
  /** `sign-up` sets a password for a new account; `sign-in` continues an existing one. */
  accept: (ticket: string, password: string, mode: 'sign-up' | 'sign-in') => Promise<AuthResult>;
}

/** Two-step sign-in with an authenticator app (required for admins and the owner). */
export interface TwoStep {
  loaded: boolean;
  enabled: boolean;
  /** Starts setup: a secret and an otpauth:// URI for the QR code. */
  start: () => Promise<{ secret: string; uri: string } | { error: string }>;
  confirm: (code: string) => Promise<AuthResult>;
  /** One-time codes for when the phone is lost. */
  backupCodes: () => Promise<string[]>;
}

export interface EmailSignUp {
  busy: boolean;
  /** Creates the account and emails a verification code. Returns `verify` on success. */
  start: (email: string, password: string) => Promise<AuthResult>;
  verifyCode: (code: string) => Promise<AuthResult>;
  resendCode: () => Promise<AuthResult>;
}
