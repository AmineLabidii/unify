import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import {
  IsRestoringProvider,
  QueryClient,
  QueryClientProvider,
  focusManager,
  onlineManager,
  type Query,
} from '@tanstack/react-query';
import { persistQueryClientRestore, persistQueryClientSubscribe } from '@tanstack/react-query-persist-client';
import * as Network from 'expo-network';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { useSession } from './auth';

const DAY = 24 * 60 * 60_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    // Offline, queries pause and keep what they have (the default networkMode, 'online'). A day
    // in memory, so data restored from the device is still there when a screen asks for it.
    queries: { retry: 1, refetchOnWindowFocus: true, gcTime: DAY },
    // Saving fails at once when offline, with each screen's "You're offline" message, instead of
    // waiting silently for the connection.
    mutations: { networkMode: 'always' },
  },
});

if (Platform.OS !== 'web') {
  // On iOS/Android, "window focus" means the app came back to the foreground.
  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener('change', (state) => {
      setFocused(state === 'active');
    });
    return () => subscription.remove();
  });
  // The web reads the browser's online events by itself; phones ask expo-network. Only a clear
  // "not connected" counts as offline, so a doubtful reading never stops the app from trying.
  onlineManager.setEventListener((setOnline) => {
    const update = (state: { isConnected?: boolean | null }) => setOnline(state.isConnected !== false);
    Network.getNetworkStateAsync().then(update, () => undefined);
    const subscription = Network.addNetworkStateListener(update);
    return () => subscription.remove();
  });
}

/** True while the device has a connection. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => onlineManager.subscribe(onChange),
    () => onlineManager.isOnline(),
    () => true,
  );
}

// ─── Saved on the device ─────────────────────────────────────────────────────

/**
 * What the device keeps between launches, so Home, News, Campus and Study open offline with the
 * last data: posts, clubs, campus posts and reports, study folders and groups, focus settings,
 * and the person's own profile (the app needs it to know where they belong). Nothing else.
 */
const SAVED_ON_DEVICE = new Set([
  'profile',
  'feed',
  'post',
  'important',
  'upcoming',
  'clubs',
  'club-posts',
  'lost',
  'lost-item',
  'reports',
  'report',
  'folders',
  'folder',
  'study-groups',
  'focus-prefs',
]);
/** A second lock: health and care data never reach the device's storage, even if listed above. */
const NEVER_SAVED = /^(checkins|health|care)/;

export function savedOnDevice(query: Pick<Query, 'queryKey' | 'state'>): boolean {
  const [key] = query.queryKey;
  return typeof key === 'string' && SAVED_ON_DEVICE.has(key) && !NEVER_SAVED.test(key) && query.state.status === 'success';
}

/** Bump when the shape of saved data changes, so old saves are dropped instead of misread. */
const CACHE_VERSION = 1;
const CACHE_KEY = 'unify.query-cache';

// The persister batches writes for a second. Writes only land while someone is signed in, so a
// save that was queued just before signing out can't bring their data back after it's deleted.
let savingFor: string | null = null;
const persister = createAsyncStoragePersister({
  key: CACHE_KEY,
  storage: {
    getItem: (key) => AsyncStorage.getItem(key),
    setItem: (key, value) => (savingFor ? AsyncStorage.setItem(key, value) : Promise.resolve()),
    removeItem: (key) => AsyncStorage.removeItem(key),
  },
});

/**
 * Restores what the device saved for the person signed in, then keeps saving. The save belongs
 * to their user ID: anyone else's is discarded unread, and signing out deletes it. When the
 * person changes, everything in memory goes too. Queries wait until the restore is done.
 */
function DeviceCache({ children }: { children: ReactNode }) {
  const session = useSession();
  const owner = session.status === 'loading' ? undefined : session.status === 'signed-in' ? session.userId : null;
  const previous = useRef<string | null | undefined>(undefined);
  const [restoredFor, setRestoredFor] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (owner === undefined) return;
    if (previous.current !== undefined && previous.current !== owner) queryClient.clear();
    previous.current = owner;

    let stopped = false;
    let unsubscribe: (() => void) | undefined;
    const options = {
      queryClient,
      persister,
      maxAge: 7 * DAY,
      buster: `${CACHE_VERSION}:${owner ?? 'signed-out'}`,
      dehydrateOptions: { shouldDehydrateQuery: savedOnDevice, shouldDehydrateMutation: () => false },
    };
    // Signed out, this deletes the last person's save (its buster doesn't match) and saves nothing.
    persistQueryClientRestore(options)
      .catch(() => undefined)
      .then(() => {
        if (stopped) return;
        if (owner) {
          savingFor = owner;
          unsubscribe = persistQueryClientSubscribe(options);
        }
        setRestoredFor(owner);
      });
    return () => {
      stopped = true;
      savingFor = null;
      unsubscribe?.();
    };
  }, [owner]);

  return <IsRestoringProvider value={owner !== undefined && restoredFor !== owner}>{children}</IsRestoringProvider>;
}

export function QueryProvider({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <DeviceCache>{children}</DeviceCache>
    </QueryClientProvider>
  );
}
