/**
 * Decides whether an exercise may be offered to the player.
 * This is the one safety filter for injuries, limits and gear. Every screen and
 * planner must use it, so a switch takes effect everywhere at once.
 */
import type { Exercise } from '../data/gameDataSchema.ts';

/** The parts of an exercise that can make it unsuitable. */
export type Demands = Pick<Exercise, 'id' | 'stresses' | 'gear' | 'floor' | 'impact'>;

/** What the player has told us in Settings. Each list holds IDs from game-data.json. */
export interface PlayerSituation {
  injuries: readonly string[];
  limits: readonly string[];
  gear: readonly string[];
  switchedOff: readonly string[];
}

/** True when nothing the player told us rules this exercise out. */
export function isAvailable(exercise: Demands, player: PlayerSituation): boolean {
  if (player.switchedOff.includes(exercise.id)) return false;
  if (stressesAny(exercise, player.injuries)) return false;
  if (exercise.floor && player.limits.includes('no_floor')) return false;
  if (exercise.impact && player.limits.includes('no_impact')) return false;
  return exercise.gear.every((item) => player.gear.includes(item));
}

/** True when the exercise works any of these body areas. */
export function stressesAny(exercise: Pick<Demands, 'stresses'>, areas: readonly string[]): boolean {
  return exercise.stresses.some((area) => areas.includes(area));
}

/**
 * Picks the exercise to offer from a list. Available ones that avoid sore areas
 * come first, then any available one, in the order listed. Returns undefined
 * when nothing is safe. `exclude` leaves out exercises already in the session.
 */
export function pickExercise(
  options: readonly Exercise[],
  player: PlayerSituation,
  sore: readonly string[],
  exclude: readonly string[] = [],
): Exercise | undefined {
  const available = options.filter((option) => isAvailable(option, player) && !exclude.includes(option.id));
  return available.find((option) => !stressesAny(option, sore)) ?? available[0];
}

/** Why exercises are unavailable. The lists hold IDs from game-data.json. */
export interface Blockers {
  injuries: string[];
  limits: string[];
  gear: string[];
  switchedOff: boolean;
}

/** Collects everything that rules out any of these exercises, so a message can give the true reason. */
export function findBlockers(exercises: readonly Demands[], player: PlayerSituation): Blockers {
  const needed = exercises.flatMap((exercise) => exercise.gear);
  return {
    injuries: player.injuries.filter((area) => exercises.some((exercise) => exercise.stresses.includes(area))),
    limits: player.limits.filter((limit) =>
      exercises.some((exercise) => (limit === 'no_floor' && exercise.floor) || (limit === 'no_impact' && exercise.impact)),
    ),
    gear: [...new Set(needed.filter((item) => !player.gear.includes(item)))],
    switchedOff: exercises.some((exercise) => player.switchedOff.includes(exercise.id)),
  };
}
