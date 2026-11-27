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

/** Outcome of a sign-in or sign-up step. `code` maps to a string under auth.errors.*. */
export type AuthResult =
  | { kind: 'done' }
  | { kind: 'verify' }
  | { kind: 'error'; code: string; message?: string };

export interface PasswordSignIn {
  busy: boolean;
  /** Email + password. Returns `verify` when the provider asks for an emailed code. */
  signIn: (email: string, password: string) => Promise<AuthResult>;
  verifyCode: (code: string) => Promise<AuthResult>;
  resendCode: () => Promise<AuthResult>;
}

export interface EmailSignUp {
  busy: boolean;
  /** Creates the account and emails a verification code. Returns `verify` on success. */
  start: (email: string, password: string) => Promise<AuthResult>;
  verifyCode: (code: string) => Promise<AuthResult>;
  resendCode: () => Promise<AuthResult>;
}
