import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Small key-value store for preferences (theme, language).
 * SecureStore on iOS/Android, localStorage on the web.
 * Keys may only contain letters, digits, ".", "-" and "_".
 */
const isWeb = Platform.OS === 'web';

function webStore(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null; // private mode or blocked storage
  }
}

export const storage = {
  /** Synchronous read. Web only; returns null on native, where you should use get(). */
  getSync(key: string): string | null {
    return isWeb ? (webStore()?.getItem(key) ?? null) : null;
  },

  async get(key: string): Promise<string | null> {
    try {
      return isWeb ? (webStore()?.getItem(key) ?? null) : await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },

  async set(key: string, value: string): Promise<void> {
    try {
      if (isWeb) webStore()?.setItem(key, value);
      else await SecureStore.setItemAsync(key, value);
    } catch {
      // A failed preference write is not worth interrupting anyone for.
    }
  },

  async remove(key: string): Promise<void> {
    try {
      if (isWeb) webStore()?.removeItem(key);
      else await SecureStore.deleteItemAsync(key);
    } catch {
      // ignore
    }
  },
};
