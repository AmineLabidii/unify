/**
 * The focus timer's end notice. Phones use focusAlert.native.ts (a local notification); the
 * web does nothing here: the timer's own end sound plays in the open tab, and expo-notifications
 * can't schedule on the web. Both files export the same functions.
 */

type Notice = { title: string; body: string; sound: boolean; channelName: string };

export function scheduleFocusEnd(_endsAt: number, _notice: Notice): void {}

export function cancelFocusEnd(): void {}
