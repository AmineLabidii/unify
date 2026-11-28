/**
 * Calendar days as "YYYY-MM-DD" strings in the device's time zone. Check-ins belong to the day
 * the student lived, not to a UTC instant, so every health screen works in these.
 */

const pad = (n: number) => String(n).padStart(2, '0');

export function toDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local midnight of a day string. */
export function fromDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

export function today(): string {
  return toDay(new Date());
}

export function addDays(day: string, n: number): string {
  const date = fromDay(day);
  date.setDate(date.getDate() + n);
  return toDay(date);
}

/** Monday of the week containing `day` (the Tunisian and ISO convention). */
export function startOfWeek(day: string): string {
  const date = fromDay(day);
  return addDays(day, -((date.getDay() + 6) % 7));
}

export function startOfMonth(day: string): string {
  return `${day.slice(0, 8)}01`;
}

export function endOfMonth(day: string): string {
  const date = fromDay(startOfMonth(day));
  date.setMonth(date.getMonth() + 1);
  date.setDate(0);
  return toDay(date);
}

export function addMonths(day: string, n: number): string {
  const date = fromDay(startOfMonth(day));
  date.setMonth(date.getMonth() + n);
  return toDay(date);
}

/** Every day from `from` to `to`, both included. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) out.push(day);
  return out;
}

/** The seven days of the week containing `day`, Monday first. */
export function weekDays(day: string): string[] {
  const start = startOfWeek(day);
  return daysBetween(start, addDays(start, 6));
}
