/**
 * Times of day on the 24-hour clock in every language, as Tunisian timetables write them.
 * CLDR gives fr-TN and ar-TN a 12-hour clock ("09:30 PM", "09:30 م"), while en-GB already uses
 * 24 hours, so every time the app prints spreads this in.
 */
export const clock = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const satisfies Intl.DateTimeFormatOptions;

/** Date formatting in the reader's language (Tunisian conventions; Latin digits in Arabic). */
export function formatDate(iso: string, localeTag: string): string {
  return new Intl.DateTimeFormat(localeTag, { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(iso),
  );
}

export function formatDateTime(iso: string, localeTag: string): string {
  return new Intl.DateTimeFormat(localeTag, { day: 'numeric', month: 'short', ...clock }).format(new Date(iso));
}
