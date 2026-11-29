import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import i18n from '@/i18n';

import { beforeSignOut } from './auth';
import { env } from './env';
import { storage } from './storage';
import { supabase } from './supabase';

/**
 * Push notifications for club posts, on phones. Each phone decides for itself: the choice and
 * the phone's Expo token are kept on the phone, and the database only knows the token while
 * notifications are on. Permission is asked the first time it matters (following a club), not at
 * launch. Signing out unlinks the phone. The web has its own file (push.ts) that does nothing.
 *
 * Expo Go on Android can't receive remote pushes (SDK 53+), and a build needs the EAS project ID
 * (`npx eas-cli init`) plus FCM and APNs credentials: docs/SETUP.md, step 12.
 */

export type ClubPushState = 'on' | 'off' | 'blocked' | 'unavailable';

export class PushError extends Error {
  constructor(readonly code: 'network' | 'unknown') {
    super(code);
  }
}

const CHOICE_KEY = 'unify.club-push';
const TOKEN_KEY = 'unify.club-push-token';
const CHANNEL = 'club-posts';

// While the app is open, a club post still shows as a banner. The focus timer's end notice never
// does: the open timer already says it (decision 32).
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const club = notification.request.content.data?.kind === 'club-post';
    return { shouldShowBanner: club, shouldShowList: club, shouldPlaySound: club, shouldSetBadge: false };
  },
});

// Unlink this phone before the session ends, so the next person to sign in on it doesn't get the
// last one's club posts.
beforeSignOut(async () => {
  const token = await storage.get(TOKEN_KEY);
  await storage.remove(TOKEN_KEY);
  await storage.remove(CHOICE_KEY);
  if (token && supabase) await supabase.rpc('unregister_push_token', { p_token: token });
});

function projectId(): string | null {
  const id = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  return typeof id === 'string' && id.length > 0 ? id : null;
}

function available(): boolean {
  const expoGoOnAndroid = Constants.executionEnvironment === ExecutionEnvironment.StoreClient && Platform.OS === 'android';
  return !env.previewRole && supabase !== null && projectId() !== null && !expoGoOnAndroid;
}

async function deviceToken(): Promise<string | null> {
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId: projectId() ?? undefined })).data;
  } catch {
    return null;
  }
}

async function register(token: string): Promise<void> {
  const { error } = await supabase!.rpc('register_push_token', { p_token: token, p_platform: Platform.OS });
  if (error) throw new PushError(/failed to fetch|network/i.test(error.message) ? 'network' : 'unknown');
  await storage.set(TOKEN_KEY, token);
}

/** Where this phone stands for club-post notifications. */
export async function getClubPushState(): Promise<ClubPushState> {
  if (!available()) return 'unavailable';
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && !permission.canAskAgain) return 'blocked';
  return permission.granted && (await storage.get(CHOICE_KEY)) === 'on' ? 'on' : 'off';
}

/** Turns them on: asks for permission if it still can, then links this phone to the account. */
export async function enableClubPush(): Promise<ClubPushState> {
  if (!available()) return 'unavailable';
  if (Platform.OS === 'android') {
    // Android 13 shows the permission prompt only once a channel exists.
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: i18n.t('settings.notifications.clubPosts'),
      importance: Notifications.AndroidImportance.DEFAULT,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  }
  if (!permission.granted) {
    await storage.set(CHOICE_KEY, 'off');
    return permission.canAskAgain ? 'off' : 'blocked';
  }
  const token = await deviceToken();
  if (!token) return 'unavailable';
  await register(token);
  await storage.set(CHOICE_KEY, 'on');
  return 'on';
}

/** Turns them off for this phone. */
export async function disableClubPush(): Promise<void> {
  const token = await storage.get(TOKEN_KEY);
  if (token && supabase) {
    const { error } = await supabase.rpc('unregister_push_token', { p_token: token });
    if (error) throw new PushError(/failed to fetch|network/i.test(error.message) ? 'network' : 'unknown');
  }
  await storage.remove(TOKEN_KEY);
  await storage.set(CHOICE_KEY, 'off');
}

/** After a student follows a club: turn notifications on, unless this phone already decided. */
export async function offerClubPushAfterFollow(): Promise<void> {
  if (!available() || (await storage.get(CHOICE_KEY))) return;
  await enableClubPush().catch(() => undefined);
}

/** At launch: tokens can change, so a phone that has them on registers again. */
export async function refreshClubPush(): Promise<void> {
  if (!available() || (await storage.get(CHOICE_KEY)) !== 'on') return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  const token = await deviceToken();
  if (token) await register(token).catch(() => undefined);
}

/** Opens the post when a club-post notification is tapped, including the tap that opened the app. */
export function useClubPushes(): void {
  useEffect(() => {
    refreshClubPush().catch(() => undefined);
    const open = (response: Notifications.NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url;
      if (typeof url !== 'string' || !url.startsWith('/announcements/')) return;
      Notifications.clearLastNotificationResponse();
      router.push(url as Href);
    };
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
}
