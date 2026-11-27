import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { useEffect, useRef, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { useSession } from './auth';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: true },
  },
});

// On iOS/Android, "window focus" means the app came back to the foreground.
if (Platform.OS !== 'web') {
  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener('change', (state) => {
      setFocused(state === 'active');
    });
    return () => subscription.remove();
  });
}

/** Drops every cached query when the signed-in user changes, so no data leaks between accounts. */
function ClearCacheOnUserChange() {
  const session = useSession();
  const userId = session.status === 'signed-in' ? session.userId : null;
  const previous = useRef(userId);
  useEffect(() => {
    if (previous.current !== userId) {
      queryClient.clear();
      previous.current = userId;
    }
  }, [userId]);
  return null;
}

export function QueryProvider({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ClearCacheOnUserChange />
      {children}
    </QueryClientProvider>
  );
}
