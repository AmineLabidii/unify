import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { storage } from './storage';

/**
 * The focus timer's end notice on phones: one local notification at the moment the running
 * part ends, so a student who leaves the app still hears that focus or the break is over.
 *
 * - Permission is asked once, the first time a timer starts. A "no" is respected: the timer
 *   keeps working with its in-app sound.
 * - No foreground handler is set, so while the timer is open the notice isn't shown on top of
 *   the in-app sound and message.
 * - Android ties sound to the channel, so a student who chose no end sound gets a quiet one.
 * - Delivery is Android's default ("bestEffort", setExactAndAllowWhileIdle). Exact alarms need
 *   a permission that Google Play reserves for alarm-clock apps.
 *
 * The web has its own file (focusAlert.ts) that does nothing.
 */

const ASKED_KEY = 'unify.focus-alert-asked';
const CHANNEL = { sound: 'focus-end', quiet: 'focus-end-quiet' } as const;

type Notice = { title: string; body: string; sound: boolean; channelName: string };

let pending: Promise<string | null> | null = null;

/** Schedules the end notice for `endsAt` (ms since epoch), replacing any earlier one. */
export function scheduleFocusEnd(endsAt: number, notice: Notice): void {
  cancelFocusEnd();
  pending = schedule(endsAt, notice).catch(() => null);
}

/**
 * Cancels the end notice, even one still waiting for the permission answer, and clears it from
 * the notification shade if it was already shown (the student is back in the timer).
 */
export function cancelFocusEnd(): void {
  const waiting = pending;
  pending = null;
  waiting
    ?.then((id) =>
      id
        ? Promise.all([Notifications.cancelScheduledNotificationAsync(id), Notifications.dismissNotificationAsync(id)])
        : undefined,
    )
    .catch(() => undefined);
}

async function schedule(endsAt: number, notice: Notice): Promise<string | null> {
  const channelId = notice.sound ? CHANNEL.sound : CHANNEL.quiet;
  // Android 13 shows the permission prompt only once a channel exists.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: notice.channelName,
      importance: notice.sound ? Notifications.AndroidImportance.HIGH : Notifications.AndroidImportance.LOW,
      sound: notice.sound ? 'default' : null,
      vibrationPattern: notice.sound ? [0, 250, 200, 250] : null,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
  if (!(await allowed())) return null;
  // The prompt may have taken a while; a part that has already ended needs no notice.
  if (endsAt - Date.now() < 1_000) return null;
  return Notifications.scheduleNotificationAsync({
    content: { title: notice.title, body: notice.body, sound: notice.sound, data: { kind: 'focus-end' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endsAt, channelId },
  });
}

async function allowed(): Promise<boolean> {
  const now = await Notifications.getPermissionsAsync();
  if (now.granted || now.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return true;
  if (!now.canAskAgain || (await storage.get(ASKED_KEY))) return false;
  await storage.set(ASKED_KEY, '1');
  const answer = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return answer.granted;
}
