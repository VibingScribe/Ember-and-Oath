/**
 * Calendar arithmetic for the game. A game day starts at 4 a.m. (set in
 * game-data.json) and a week starts on Monday. Days are plain "YYYY-MM-DD" text,
 * so clock changes and time zones cannot shift a session that is already saved.
 */

/** A game day, such as "2026-12-16". Days in this form also sort correctly as text. */
export type Day = string;

const MS_PER_DAY = 86_400_000;

/** The game day for a moment on the phone's clock. Before the start hour, it is still yesterday. */
export function gameDay(now: Date, dayStartsAtHour: number): Day {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (now.getHours() < dayStartsAtHour) date.setDate(date.getDate() - 1);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The day a number of days later, or earlier when the number is negative. */
export function addDays(day: Day, count: number): Day {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * MS_PER_DAY).toISOString().slice(0, 10);
}

/** How many days `to` is after `from`. */
export function daysBetween(from: Day, to: Day): number {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY;
}

/** The Monday of the week that contains this day. */
export function weekStart(day: Day): Day {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // Sunday is 0
  return addDays(day, -((weekday + 6) % 7));
}
