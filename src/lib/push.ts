/**
 * Push notifications for club posts. Phones use push.native.ts; the web can't receive them, so
 * here everything says "unavailable" and does nothing. Both files export the same names.
 */

export type ClubPushState = 'on' | 'off' | 'blocked' | 'unavailable';

export class PushError extends Error {
  constructor(readonly code: 'network' | 'unknown') {
    super(code);
  }
}

export async function getClubPushState(): Promise<ClubPushState> {
  return 'unavailable';
}

export async function enableClubPush(): Promise<ClubPushState> {
  return 'unavailable';
}

export async function disableClubPush(): Promise<void> {}

export async function offerClubPushAfterFollow(): Promise<void> {}

export async function refreshClubPush(): Promise<void> {}

export function useClubPushes(): void {}
