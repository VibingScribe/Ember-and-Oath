/**
 * Checks the draft warm-up and cooldown against every injury and limit switch, so
 * it is ready to use once the owner approves it. Milestone 1 will move it into
 * game-data.json and fold these checks into Part A.
 */
import { expect, test } from 'vitest';
import draft from '../../content/drafts/warmup-cooldown.json';
import { gameData } from '../../src/data/gameData.ts';
import { isAvailable } from '../../src/engine/availability.ts';
import { everyCombination } from './combinations.ts';

const injuries = gameData.injuries.map((entry) => entry.id);
const limits = gameData.limits.map((entry) => entry.id);
const { warmupMinutes, cooldownMinutes } = gameData.rules.schedule;

/** How many moves remain with these switches on. */
function countLeft(moves: typeof draft.warmup, switches: { injuries: string[]; limits: string[] }): number {
  return moves.filter((move) => isAvailable(move, { ...switches, gear: [], switchedOff: [] })).length;
}

test('uses known injury tags and IDs that are not taken', () => {
  const taken = gameData.nodes.flatMap((skill) => skill.options.map((option) => option.id));
  const moves = [...draft.warmup, ...draft.cooldown];
  const ids = moves.map((move) => move.id);
  expect(new Set([...ids, ...taken]).size).toBe(ids.length + taken.length);
  for (const move of moves) expect(injuries, move.id).toEqual(expect.arrayContaining(move.stresses));
});

test('fills the planned minutes when nothing is switched on', () => {
  const seconds = (moves: typeof draft.warmup) => moves.reduce((total, move) => total + move.seconds, 0);
  expect(seconds(draft.warmup)).toBeGreaterThanOrEqual(warmupMinutes * 60);
  expect(seconds(draft.cooldown)).toBeGreaterThanOrEqual(cooldownMinutes * 60);
});

test('one injury still leaves a full warm-up and at least three cooldown moves', () => {
  for (const injury of injuries) {
    const switches = { injuries: [injury], limits };
    const needed = (warmupMinutes * 60) / draft.warmup[0]!.seconds;
    expect(countLeft(draft.warmup, switches), injury).toBeGreaterThanOrEqual(needed);
    expect(countLeft(draft.cooldown, switches), injury).toBeGreaterThanOrEqual(3);
  }
});

test('every combination of switches leaves at least one move in each', () => {
  for (const combination of everyCombination(injuries)) {
    const switches = { injuries: combination, limits };
    expect(countLeft(draft.warmup, switches)).toBeGreaterThan(0);
    expect(countLeft(draft.cooldown, switches)).toBeGreaterThan(0);
  }
});
