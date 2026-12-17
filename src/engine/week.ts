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

/** The part of a week that planning needs. */
export type WeekGoal = Pick<Week, 'start' | 'goal'>;

export interface WeekProgress {
  goal: number;
  /** Days this week with a session that counts. */
  done: number;
  /** Day types still to come, in order. */
  left: DayType[];
}

/**
 * Adds every week up to this one that is not on the list yet, including weeks
 * when the app stayed closed. The goal is fixed when the week starts, so changing
 * the number of days takes effect next Monday. In the player's first week the
 * goal is never more than the days left, counting today. Returns the same list
 * when nothing is new.
 */
export function fillWeeks(weeks: Week[], today: Day, daysPerWeek: number, away = false): Week[] {
  const thisWeek = weekStart(today);
  const blank = { away, result: null, tokensUsed: 0, rewards: [] };
  const last = weeks.at(-1);
  if (!last) {
    const daysLeft = DAYS_IN_WEEK - daysBetween(thisWeek, today);
    return [{ start: thisWeek, goal: Math.min(daysPerWeek, daysLeft), ...blank }];
  }
  const added: Week[] = [];
  for (let start = addDays(last.start, DAYS_IN_WEEK); start <= thisWeek; start = addDays(start, DAYS_IN_WEEK)) {
    added.push({ start, goal: daysPerWeek, ...blank });
  }
  return added.length ? [...weeks, ...added] : weeks;
}

/** The sessions that count toward a goal: the first training session or short quest of each day. */
function countingEvents(events: readonly SessionEvent[]): SessionEvent[] {
  const days = new Set<Day>();
  return [...events]
    .sort((a, b) => a.id - b.id)
    .filter((event) => {
      if (event.kind === 'recovery' || days.has(event.day)) return false;
      days.add(event.day);
      return true;
    });
}

/** The sessions that count toward the goal of the week starting on this Monday. */
function countingInWeek(events: readonly SessionEvent[], start: Day): SessionEvent[] {
  return countingEvents(events).filter((event) => weekStart(event.day) === start);
}

/** How many sessions count toward the goal of the week starting on this Monday. */
export function sessionsInWeek(events: readonly SessionEvent[], start: Day): number {
  return countingInWeek(events, start).length;
}

/**
 * Crosses finished sessions off the week's list. Each one removes the first
 * entry of its own type, so a short strength quest uses up a strength turn. A
 * Mobility short quest counts toward the goal but removes nothing.
 */
export function weekProgress(
  data: GameData,
  weeks: readonly WeekGoal[],
  events: readonly SessionEvent[],
  today: Day,
): WeekProgress {
  const start = weekStart(today);
  const goal = weeks.find((week) => week.start === start)?.goal ?? data.rules.schedule.defaultDays;
  const thisWeek = countingInWeek(events, start);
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
