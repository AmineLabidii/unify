/**
 * Auth facade. Import auth from here only, never from the provider SDK.
 * To swap providers, write a new implementation with the same exports as ./clerk and select it
 * below.
 */
import { env } from '@/lib/env';

import * as clerk from './clerk';
import * as preview from './preview';

const impl = env.previewRole ? preview : clerk;

export const AuthProvider = impl.AuthProvider;
export const useSession = impl.useSession;
export const usePasswordSignIn = impl.usePasswordSignIn;
export const useEmailSignUp = impl.useEmailSignUp;
export const useInvitationAcceptance = impl.useInvitationAcceptance;
export const useTwoStep = impl.useTwoStep;

export { beforeSignOut } from './hooks';
export { getAccessToken } from './token';
export { authErrorText, emailDomain, PASSWORD_MIN_LENGTH, validateEmail } from './errors';
export type {
  AuthResult,
  EmailSignUp,
  InvitationAcceptance,
  PasswordSignIn,
  Session,
  TwoStep,
  VerifyChannel,
} from './types';
