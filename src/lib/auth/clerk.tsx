import { ClerkProvider, useAuth, useSignIn, useSignUp, useUser } from '@clerk/expo';
import { resourceCache } from '@clerk/expo/resource-cache';
import { tokenCache } from '@clerk/expo/token-cache';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { env } from '@/lib/env';

import { authError, toAuthError } from './errors';
import { runBeforeSignOut } from './hooks';
import { setAccessTokenGetter } from './token';
import type {
  AuthResult,
  EmailSignUp,
  InvitationAcceptance,
  PasswordSignIn,
  Session,
  TwoStep,
  VerifyChannel,
} from './types';

/**
 * Clerk implementation of the auth facade. This is the only file that imports Clerk.
 *
 * Supabase accepts Clerk session tokens directly (Supabase "third-party auth"), so RLS reads
 * the Clerk user ID from auth.jwt()->>'sub'. Setup steps: docs/SETUP.md.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider
      publishableKey={env.clerkPublishableKey}
      tokenCache={tokenCache}
      // Phones keep Clerk's last session and settings, so the app knows who is signed in while
      // offline and can open what the device saved. (It stores through SecureStore: not on the web.)
      __experimental_resourceCache={Platform.OS === 'web' ? undefined : resourceCache}
    >
      <TokenBridge />
      {children}
    </ClerkProvider>
  );
}

/** Hands the current session token to the Supabase client. */
function TokenBridge() {
  const { getToken, isSignedIn } = useAuth();
  useEffect(() => {
    setAccessTokenGetter(isSignedIn ? () => getToken() : null);
    return () => setAccessTokenGetter(null);
  }, [getToken, isSignedIn]);
  return null;
}

export function useSession(): Session {
  const { isLoaded, isSignedIn, userId, signOut } = useAuth();
  const { user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress ?? null;
  const firstName = user?.firstName ?? null;

  return useMemo<Session>(() => {
    const out = async () => {
      await runBeforeSignOut();
      await signOut();
    };
    if (!isLoaded) return { status: 'loading', signOut: out };
    if (!isSignedIn || !userId) return { status: 'signed-out', signOut: out };
    return { status: 'signed-in', userId, email, firstName, signOut: out };
  }, [isLoaded, isSignedIn, userId, email, firstName, signOut]);
}

/** Wraps an async step with a busy flag and turns thrown errors into AuthResults. */
function useStep() {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (step: () => Promise<AuthResult>): Promise<AuthResult> => {
    setBusy(true);
    try {
      return await step();
    } catch (error) {
      return toAuthError(error);
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, run };
}

type SignInResource = NonNullable<ReturnType<typeof useSignIn>['signIn']>;

/** After any sign-in step: activate the session, or ask for a second step. */
async function continueSignIn(signIn: SignInResource): Promise<AuthResult> {
  if (signIn.status === 'complete') {
    const { error } = await signIn.finalize();
    return error ? toAuthError(error) : { kind: 'done' };
  }
  if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
    const factors = signIn.supportedSecondFactors ?? [];
    // Authenticator app first (admins have one); otherwise an emailed code (new-device check).
    if (factors.some((f) => f.strategy === 'totp')) return { kind: 'verify', channel: 'totp' };
    if (factors.some((f) => f.strategy === 'email_code')) {
      const { error } = await signIn.mfa.sendEmailCode();
      return error ? toAuthError(error) : { kind: 'verify', channel: 'email' };
    }
    return authError('second_factor_required');
  }
  return authError('unknown');
}

export function usePasswordSignIn(): PasswordSignIn {
  const { signIn } = useSignIn();
  const { busy, run } = useStep();

  const signInWithPassword = useCallback(
    (email: string, password: string) =>
      run(async () => {
        if (!signIn) return authError('not_ready');
        const { error } = await signIn.password({ emailAddress: email.trim(), password });
        if (error) return toAuthError(error);
        return continueSignIn(signIn);
      }),
    [run, signIn],
  );

  const verifyCode = useCallback(
    (code: string, channel: VerifyChannel = 'email') =>
      run(async () => {
        if (!signIn) return authError('not_ready');
        const trimmed = code.trim();
        const { error } =
          channel === 'totp'
            ? await signIn.mfa.verifyTOTP({ code: trimmed })
            : channel === 'backup'
              ? await signIn.mfa.verifyBackupCode({ code: trimmed })
              : await signIn.mfa.verifyEmailCode({ code: trimmed });
        if (error) return toAuthError(error);
        return continueSignIn(signIn);
      }),
    [run, signIn],
  );

  const resendCode = useCallback(
    () =>
      run(async () => {
        if (!signIn) return authError('not_ready');
        const { error } = await signIn.mfa.sendEmailCode();
        return error ? toAuthError(error) : { kind: 'verify', channel: 'email' };
      }),
    [run, signIn],
  );

  return { busy, signIn: signInWithPassword, verifyCode, resendCode };
}

export function useEmailSignUp(): EmailSignUp {
  const { signUp } = useSignUp();
  const { busy, run } = useStep();

  const start = useCallback(
    (email: string, password: string) =>
      run(async () => {
        if (!signUp) return authError('not_ready');
        const created = await signUp.password({ emailAddress: email.trim(), password });
        if (created.error) return toAuthError(created.error);
        const sent = await signUp.verifications.sendEmailCode();
        return sent.error ? toAuthError(sent.error) : { kind: 'verify', channel: 'email' };
      }),
    [run, signUp],
  );

  const verifyCode = useCallback(
    (code: string) =>
      run(async () => {
        if (!signUp) return authError('not_ready');
        const { error } = await signUp.verifications.verifyEmailCode({ code: code.trim() });
        if (error) return toAuthError(error);
        if (signUp.status !== 'complete') return authError('unknown');
        const finished = await signUp.finalize();
        return finished.error ? toAuthError(finished.error) : { kind: 'done' };
      }),
    [run, signUp],
  );

  const resendCode = useCallback(
    () =>
      run(async () => {
        if (!signUp) return authError('not_ready');
        const { error } = await signUp.verifications.sendEmailCode();
        return error ? toAuthError(error) : { kind: 'verify', channel: 'email' };
      }),
    [run, signUp],
  );

  return { busy, start, verifyCode, resendCode };
}

/** Accepts a Clerk invitation link (__clerk_ticket): set a password, or continue signing in. */
export function useInvitationAcceptance(): InvitationAcceptance {
  const { signUp } = useSignUp();
  const { signIn } = useSignIn();
  const { busy, run } = useStep();

  const accept = useCallback(
    (ticket: string, password: string, mode: 'sign-up' | 'sign-in') =>
      run(async () => {
        if (mode === 'sign-in') {
          if (!signIn) return authError('not_ready');
          const { error } = await signIn.ticket({ ticket });
          if (error) return toAuthError(error);
          return continueSignIn(signIn);
        }
        if (!signUp) return authError('not_ready');
        const started = await signUp.ticket({ ticket });
        if (started.error) return toAuthError(started.error);
        if (signUp.status !== 'complete') {
          const updated = await signUp.update({ password });
          if (updated.error) return toAuthError(updated.error);
        }
        if (signUp.status !== 'complete') return authError('unknown');
        const finished = await signUp.finalize();
        return finished.error ? toAuthError(finished.error) : { kind: 'done' };
      }),
    [run, signIn, signUp],
  );

  return { busy, accept };
}

/** Authenticator-app two-step sign-in for the signed-in user. */
export function useTwoStep(): TwoStep {
  const { user, isLoaded } = useUser();

  const start = useCallback(async () => {
    if (!user) return { error: 'not_ready' };
    try {
      const totp = await user.createTOTP();
      return { secret: totp.secret ?? '', uri: totp.uri ?? '' };
    } catch (error) {
      return { error: toAuthError(error).code };
    }
  }, [user]);

  const confirm = useCallback(
    async (code: string): Promise<AuthResult> => {
      if (!user) return authError('not_ready');
      try {
        await user.verifyTOTP({ code: code.trim() });
        await user.reload(); // so twoFactorEnabled is true right away
        return { kind: 'done' };
      } catch (error) {
        return toAuthError(error);
      }
    },
    [user],
  );

  const backupCodes = useCallback(async () => {
    if (!user) return [];
    try {
      const result = await user.createBackupCode();
      return result.codes ?? [];
    } catch {
      return [];
    }
  }, [user]);

  return { loaded: isLoaded, enabled: Boolean(user?.twoFactorEnabled), start, confirm, backupCodes };
}
