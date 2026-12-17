/** Test helpers: a ready-made player, log entries, and every combination of a list. */
import { gameData } from '../../src/data/gameData.ts';
import type { Profile, SessionEvent } from '../../src/data/saveSchema.ts';
import { getExercise, type TrainingType } from '../../src/engine/library.ts';
import type { Rng } from '../../src/engine/loot.ts';
import type { Plan, PlanContext } from '../../src/engine/planner.ts';
import { NO_PROGRESS } from '../../src/engine/progression.ts';

export const MONDAY = '2026-12-14';
export const TUESDAY = '2026-12-15';
export const WEDNESDAY = '2026-12-16';
export const THURSDAY = '2026-12-17';

export const injuryIds = gameData.injuries.map((entry) => entry.id);
export const limitIds = gameData.limits.map((entry) => entry.id);

/** A default player with any details changed. */
export function player(changes: Partial<Profile> = {}): Profile {
  const { defaultDays, defaultMinutes } = gameData.rules.schedule;
  const none = { injuries: [], limits: [], gear: [], switchedOff: [] };
  return { name: 'Tester', gender: null, ...none, days: defaultDays, minutes: defaultMinutes, ...changes };
}

/** What the planner sees: a default player on a Monday, with any details changed. */
export function context(changes: Partial<PlanContext> = {}): PlanContext {
  const profile = changes.profile ?? player();
  const weeks = [{ start: MONDAY, goal: profile.days }];
  return { data: gameData, profile, progress: NO_PROGRESS, weeks, events: [], sore: [], today: MONDAY, ...changes };
}

/** A finished session in the log, with one set recorded for each exercise. */
export function logged(
  day: string,
  type: TrainingType,
  exerciseIds: string[] = [],
  kind: SessionEvent['kind'] = 'training',
): SessionEvent {
  const id = Date.parse(`${day}T12:00:00Z`);
  const steps = exerciseIds.map((exerciseId) => ({
    exerciseId, sets: 1, amount: 1, results: [1], effort: 'right' as const, goodForm: null, trial: false, status: 'done' as const,
  }));
  return { id, day, endedAt: id, kind, type, sore: [], painReported: false, steps, rewards: [] };
}

export const exerciseIds = (plan: Plan | null | undefined) => plan?.steps.map((step) => step.exerciseId) ?? [];
export const branchIds = (plan: Plan | null | undefined) =>
  exerciseIds(plan).map((id) => getExercise(gameData, id).branch.id);

/** Chance that always rolls this face of the die. `pick` chooses the item, from 0 up to 1. */
export function rollOf(face: number, pick = 0): Rng {
  let isDie = false;
  return () => {
    isDie = !isDie;
    return isDie ? (face - 0.5) / gameData.rules.loot.die : pick;
  };
}

/** Chance that looks random but gives the same numbers on every run. */
export function seededRng(seed: number): Rng {
  let state = seed;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

/** Every possible selection from a list, from none of it to all of it. */
export function everyCombination(items: readonly string[]): string[][] {
  return items.reduce<string[][]>((sets, item) => [...sets, ...sets.map((set) => [...set, item])], [[]]);
}
