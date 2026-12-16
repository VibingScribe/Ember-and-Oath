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
  if (exercise.stresses.some((area) => player.injuries.includes(area))) return false;
  if (exercise.floor && player.limits.includes('no_floor')) return false;
  if (exercise.impact && player.limits.includes('no_impact')) return false;
  return exercise.gear.every((item) => player.gear.includes(item));
}
