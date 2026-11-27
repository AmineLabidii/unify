import { ClerkProvider, useAuth, useSignIn, useSignUp, useUser } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { env } from '@/lib/env';

import { authError, toAuthError } from './errors';
import { setAccessTokenGetter } from './token';
import type { AuthResult, EmailSignUp, PasswordSignIn, Session } from './types';

/**
 * Clerk implementation of the auth facade. This is the only file that imports Clerk.
 *
 * Supabase accepts Clerk session tokens directly (Supabase "third-party auth"), so RLS reads
 * the Clerk user ID from auth.jwt()->>'sub'. Setup steps: docs/SETUP.md.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider publishableKey={env.clerkPublishableKey} tokenCache={tokenCache}>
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

/** After any sign-in step: activate the session, or ask for an emailed code. */
async function continueSignIn(signIn: SignInResource): Promise<AuthResult> {
  if (signIn.status === 'complete') {
    const { error } = await signIn.finalize();
    return error ? toAuthError(error) : { kind: 'done' };
  }
  if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
    // New-device check or email two-step: both are an emailed code.
    const emailCode = signIn.supportedSecondFactors?.some((f) => f.strategy === 'email_code');
    if (!emailCode) return authError('second_factor_required');
    const { error } = await signIn.mfa.sendEmailCode();
    return error ? toAuthError(error) : { kind: 'verify' };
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
    (code: string) =>
      run(async () => {
        if (!signIn) return authError('not_ready');
        const { error } = await signIn.mfa.verifyEmailCode({ code: code.trim() });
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
        return error ? toAuthError(error) : { kind: 'verify' };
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
        return sent.error ? toAuthError(sent.error) : { kind: 'verify' };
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
        return error ? toAuthError(error) : { kind: 'verify' };
      }),
    [run, signUp],
  );

  return { busy, start, verifyCode, resendCode };
}
