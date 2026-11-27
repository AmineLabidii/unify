import { type ReactNode } from 'react';

import { env } from '@/lib/env';

import { setAccessTokenGetter } from './token';
import type { AuthResult, EmailSignUp, InvitationAcceptance, PasswordSignIn, Session, TwoStep } from './types';

/**
 * Development-only stand-in for the auth provider (EXPO_PUBLIC_DEV_PREVIEW_ROLE).
 * Always signed in, never talks to a server, and sends no token, so the database rejects
 * every request from it. It exists so screens can be built and reviewed before keys exist.
 */
const signOut = async () => undefined;
const session: Session =
  env.previewRole === 'signed-out'
    ? { status: 'signed-out', signOut }
    : {
        status: 'signed-in',
        userId: 'preview-user',
        email: 'preview@unify.local',
        firstName: 'Yasmine',
        signOut,
      };

export function AuthProvider({ children }: { children: ReactNode }) {
  setAccessTokenGetter(null);
  return <>{children}</>;
}

export function useSession(): Session {
  return session;
}

// Forms in the signed-out preview go nowhere, on purpose.
const done = async (): Promise<AuthResult> => ({ kind: 'done' });

export function usePasswordSignIn(): PasswordSignIn {
  return { busy: false, signIn: done, verifyCode: done, resendCode: done };
}

export function useEmailSignUp(): EmailSignUp {
  return { busy: false, start: done, verifyCode: done, resendCode: done };
}

export function useInvitationAcceptance(): InvitationAcceptance {
  return { busy: false, accept: done };
}

export function useTwoStep(): TwoStep {
  return {
    loaded: true,
    // EXPO_PUBLIC_DEV_PREVIEW_TWO_STEP=off shows the admin two-step setup in the preview.
    enabled: process.env.EXPO_PUBLIC_DEV_PREVIEW_TWO_STEP !== 'off',
    start: async () => ({ secret: 'PREVIEW0SECRET0KEY', uri: 'otpauth://totp/Unify:preview?secret=PREVIEW0SECRET0KEY&issuer=Unify' }),
    confirm: done,
    backupCodes: async () => [],
  };
}
