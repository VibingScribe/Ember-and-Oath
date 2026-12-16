/**
 * Works out where the player is in their week: the goal, what is done, and which
 * kinds of training are still to come. The plan is a queue, not a calendar, so a
 * missed day is simply next in line.
 */
import type { GameData } from '../data/gameDataSchema.ts';
import type { SessionEvent, Week } from '../data/saveSchema.ts';
import { addDays, daysBetween, weekStart, type Day } from './days.ts';

const DAYS_IN_WEEK = 7;

/** A day type from the schedule: S is strength, E is endurance. */
export type DayType = 'S' | 'E';

export interface WeekProgress {
  goal: number;
  /** Days this week with a session that counts. */
  done: number;
  /** Day types still to come, in order. */
  left: DayType[];
}

/**
 * Adds this week to the list if it is new. The goal is fixed when the week
 * starts, so changing the number of days takes effect next Monday. In the
 * player's first week the goal is never more than the days left, counting today.
 */
export function ensureWeek(weeks: readonly Week[], today: Day, daysPerWeek: number): Week[] {
  const start = weekStart(today);
  if (weeks.some((week) => week.start === start)) return [...weeks];
  const daysLeft = DAYS_IN_WEEK - daysBetween(start, today);
  const goal = weeks.length === 0 ? Math.min(daysPerWeek, daysLeft) : daysPerWeek;
  return [...weeks, { start, goal }];
}

/** The sessions that count toward a goal: the first training session or short quest of each day. */
export function countingEvents(events: readonly SessionEvent[]): SessionEvent[] {
  const days = new Set<Day>();
  return [...events]
    .sort((a, b) => a.id - b.id)
    .filter((event) => {
      if (event.kind === 'recovery' || days.has(event.day)) return false;
      days.add(event.day);
      return true;
    });
}

/**
 * Crosses finished sessions off the week's list. Each one removes the first
 * entry of its own type, so a short strength quest uses up a strength turn. A
 * Mobility short quest counts toward the goal but removes nothing.
 */
export function weekProgress(
  data: GameData,
  weeks: readonly Week[],
  events: readonly SessionEvent[],
  today: Day,
): WeekProgress {
  const start = weekStart(today);
  const end = addDays(start, DAYS_IN_WEEK - 1);
  const goal = weeks.find((week) => week.start === start)?.goal ?? data.rules.schedule.defaultDays;
  const thisWeek = countingEvents(events).filter((event) => event.day >= start && event.day <= end);
  const left = [...(data.rules.schedule.pattern[goal] ?? [])];
  for (const event of thisWeek) {
    if (event.type === 'mobility') continue;
    const index = left.indexOf(event.type === 'strength' ? 'S' : 'E');
    if (index >= 0) left.splice(index, 1);
  }
  return { goal, done: thisWeek.length, left };
}

/** True when a training session or short quest is already logged on this day. */
export function trainedOn(events: readonly SessionEvent[], day: Day): boolean {
  return events.some((event) => event.day === day && event.kind !== 'recovery');
}

/** True when strength was trained today or yesterday, so more strength must wait. */
export function strengthIsTooSoon(events: readonly SessionEvent[], today: Day): boolean {
  const recent = [today, addDays(today, -1)];
  return events.some((event) => event.kind !== 'recovery' && event.type === 'strength' && recent.includes(event.day));
}
