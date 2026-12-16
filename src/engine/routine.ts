/** Chooses warm-up and cooldown moves. They pass the same safety filter as exercises. */
import type { Move } from '../data/gameDataSchema.ts';
import { isAvailable, type PlayerSituation } from './availability.ts';

/**
 * Fills the given seconds with suitable moves, in their listed order. If too few
 * are suitable they repeat. `alreadyDone` moves are used again only after the others.
 */
export function pickMoves(
  moves: readonly Move[],
  seconds: number,
  player: PlayerSituation,
  alreadyDone: readonly string[] = [],
): string[] {
  const suitable = moves.filter((move) => isAvailable(move, player));
  const ordered = [
    ...suitable.filter((move) => !alreadyDone.includes(move.id)),
    ...suitable.filter((move) => alreadyDone.includes(move.id)),
  ];
  const picked: string[] = [];
  let left = seconds;
  for (let index = 0; ordered.length > 0 && left > 0; index += 1) {
    const move = ordered[index % ordered.length]!;
    picked.push(move.id);
    left -= move.seconds;
  }
  return picked;
}
