/**
 * Bridges the provider's session token to code that runs outside React (the Supabase client).
 * The active AuthProvider registers a getter; Supabase calls getAccessToken() per request.
 */
type TokenGetter = () => Promise<string | null>;

let getter: TokenGetter | null = null;

export function setAccessTokenGetter(next: TokenGetter | null): void {
  getter = next;
}

export async function getAccessToken(): Promise<string | null> {
  return getter ? getter() : null;
}
