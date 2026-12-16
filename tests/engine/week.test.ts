/** Game days, weekly goals, and how finished sessions are crossed off the week's list. */
import { describe, expect, test } from 'vitest';
import { gameData } from '../../src/data/gameData.ts';
import type { SessionEvent } from '../../src/data/saveSchema.ts';
import { addDays, daysBetween, gameDay, weekStart } from '../../src/engine/days.ts';
import { ensureWeek, strengthIsTooSoon, weekProgress } from '../../src/engine/week.ts';
import { logged, MONDAY, THURSDAY, TUESDAY, WEDNESDAY } from './helpers.ts';

describe('Days', () => {
  test('a day starts at 4 a.m.', () => {
    expect(gameDay(new Date(2026, 11, 16, 3, 59), 4)).toBe('2026-12-15');
    expect(gameDay(new Date(2026, 11, 16, 4, 0), 4)).toBe('2026-12-16');
    expect(gameDay(new Date(2027, 0, 1, 1, 0), 4)).toBe('2026-12-31');
  });

  test('weeks start on Monday, including across a new year', () => {
    expect(weekStart(MONDAY)).toBe(MONDAY);
    expect(weekStart('2026-12-20')).toBe(MONDAY);
    expect(weekStart('2027-01-01')).toBe('2026-12-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
  });
});

describe('Weekly goal', () => {
  test('a first week that starts late asks for no more than the days left', () => {
    expect(ensureWeek([], MONDAY, 3)[0]?.goal).toBe(3);
    expect(ensureWeek([], '2026-12-19', 3)[0]?.goal).toBe(2);
    expect(ensureWeek([], '2026-12-20', 3)[0]?.goal).toBe(1);
  });

  test('changing the number of days starts next Monday', () => {
    const weeks = ensureWeek([], MONDAY, 3);
    expect(ensureWeek(weeks, THURSDAY, 5)).toEqual(weeks);
    expect(ensureWeek(weeks, '2026-12-23', 5)[1]).toEqual({ start: '2026-12-21', goal: 5 });
  });
});

describe('Crossing off sessions', () => {
  const week = [{ start: MONDAY, goal: 3 }];
  const progress = (events: SessionEvent[]) => weekProgress(gameData, week, events, THURSDAY);

  test('each session removes the first entry of its own type', () => {
    expect(progress([])).toEqual({ goal: 3, done: 0, left: ['S', 'E', 'S'] });
    expect(progress([logged(MONDAY, 'strength')]).left).toEqual(['E', 'S']);
    expect(progress([logged(MONDAY, 'endurance', [], 'short')])).toEqual({ goal: 3, done: 1, left: ['S', 'S'] });
  });

  test('a Mobility short quest counts but removes nothing', () => {
    expect(progress([logged(MONDAY, 'mobility', [], 'short')])).toEqual({ goal: 3, done: 1, left: ['S', 'E', 'S'] });
  });

  test('recovery, a second session in a day, and other weeks do not count', () => {
    const events = [
      logged('2026-12-13', 'strength'),
      logged(MONDAY, 'mobility', [], 'recovery'),
      logged(TUESDAY, 'endurance'),
      { ...logged(TUESDAY, 'strength'), id: logged(TUESDAY, 'strength').id + 1 },
    ];
    expect(progress(events)).toEqual({ goal: 3, done: 1, left: ['S', 'S'] });
  });

  test('strength must wait a day, and a short strength quest counts as strength', () => {
    const events = [logged(MONDAY, 'strength', [], 'short')];
    expect(strengthIsTooSoon(events, MONDAY)).toBe(true);
    expect(strengthIsTooSoon(events, TUESDAY)).toBe(true);
    expect(strengthIsTooSoon(events, WEDNESDAY)).toBe(false);
  });
});
