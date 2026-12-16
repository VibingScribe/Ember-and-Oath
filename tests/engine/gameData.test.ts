/**
 * Handoff section 10, part A: the game data is complete and consistent.
 * Also proves that the build check really does catch broken data.
 */
import { describe, expect, test } from 'vitest';
import raw from '../../content/game-data.json';
import { checkGameData } from '../../src/data/checkGameData.ts';
import { gameDataSchema, type GameData } from '../../src/data/gameDataSchema.ts';
import { isAvailable } from '../../src/engine/availability.ts';
import { everyCombination } from './helpers.ts';

const data = gameDataSchema.parse(raw);
const exercises = data.nodes.flatMap((skill) => skill.options);

describe('Part A: data', () => {
  test('A1: 30 skills, 62 exercises, 40 loot items, no repeated IDs', () => {
    expect(data.nodes).toHaveLength(30);
    expect(exercises).toHaveLength(62);
    expect(data.loot).toHaveLength(40);
    const { warmup, cooldown } = data.routines;
    const ids = [...data.nodes, ...exercises, ...data.loot, ...warmup, ...cooldown].map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('A2: every required skill exists, one level lower in the same branch', () => {
    for (const skill of data.nodes) {
      for (const requiredId of skill.requires) {
        const required = data.nodes.find((candidate) => candidate.id === requiredId);
        expect(required, `${skill.id} requires ${requiredId}`).toMatchObject({
          branch: skill.branch,
          level: skill.level - 1,
        });
      }
    }
  });

  test('A3: every goal is a whole number of steps from its start', () => {
    for (const { id, start, clear, step } of exercises) expect((clear - start) % step, id).toBe(0);
  });

  test('A4: every injury and gear tag is in the master lists', () => {
    const injuries = data.injuries.map((entry) => entry.id);
    const gear = data.gear.map((entry) => entry.id);
    for (const exercise of exercises) {
      expect(injuries, exercise.id).toEqual(expect.arrayContaining(exercise.stresses));
      expect(gear, exercise.id).toEqual(expect.arrayContaining(exercise.gear));
    }
  });

  test('A5: all 256 injury combinations, with both limits on, leave a Mobility level 1 exercise', () => {
    const mobility = data.nodes.find((skill) => skill.branch === 'mobility' && skill.level === 1);
    const combinations = everyCombination(data.injuries.map((entry) => entry.id));
    expect(combinations).toHaveLength(256);
    for (const injuries of combinations) {
      const player = { injuries, limits: ['no_impact', 'no_floor'], gear: [], switchedOff: [] };
      expect(mobility?.options.some((option) => isAvailable(option, player)), injuries.join()).toBe(true);
    }
  });
});

test('Lowering-only push-up is hidden by the Knee switch, because the knees help you back up', () => {
  const lowering = exercises.find((exercise) => exercise.id === 'negative-pushup')!;
  expect(isAvailable(lowering, { injuries: ['knee'], limits: [], gear: [], switchedOff: [] })).toBe(false);
});

test('one injury still leaves a full warm-up without repeats, and at least three cooldown moves', () => {
  const { warmupMinutes } = data.rules.schedule;
  for (const { id } of data.injuries) {
    const player = { injuries: [id], limits: ['no_impact', 'no_floor'], gear: [], switchedOff: [] };
    const suitable = data.routines.warmup.filter((move) => isAvailable(move, player));
    expect(suitable.reduce((total, move) => total + move.seconds, 0), id).toBeGreaterThanOrEqual(warmupMinutes * 60);
    expect(data.routines.cooldown.filter((move) => isAvailable(move, player)).length, id).toBeGreaterThanOrEqual(3);
  }
});

describe('Build check', () => {
  /** Copies the real data, breaks one thing, and returns what the check reports. */
  function problemsAfter(breakIt: (copy: GameData) => void): string {
    const copy = structuredClone(data);
    breakIt(copy);
    return checkGameData(copy).join('\n');
  }

  test('accepts the real data', () => expect(checkGameData(raw)).toEqual([]));

  test.each<[string, (copy: GameData) => void, string]>([
    ['a repeated ID', (d) => { d.loot[1]!.id = d.loot[0]!.id; }, 'used more than once'],
    ['a missing required skill', (d) => { d.nodes[1]!.requires = ['push-9']; }, 'missing skill'],
    ['uneven steps', (d) => { d.nodes[0]!.options[0]!.step = 4; }, 'do not go from'],
    ['an unknown injury tag', (d) => { d.nodes[0]!.options[0]!.stresses = ['sholder']; }, 'unknown injury tag'],
    ['an unknown gear tag', (d) => { d.nodes[0]!.options[0]!.gear = ['sword']; }, 'unknown gear tag'],
    ['a gap in the loot die', (d) => { d.rules.loot.bands[0]!.max = 11; }, 'loot roll of 12 has 0'],
    ['no safe fallback', (d) => {
      d.nodes.find((skill) => skill.id === 'mob-1')!.options.forEach((option) => { option.stresses = ['neck']; });
    }, 'No level 1 Mobility'],
    ['an unknown injury tag on a warm-up move', (d) => { d.routines.warmup[0]!.stresses = ['kne']; }, 'unknown injury tag'],
    ['a cooldown that is too short', (d) => { d.routines.cooldown.forEach((move) => { move.seconds = 10; }); }, 'do not fill'],
    ['a warm-up with no safe fallback', (d) => {
      d.routines.warmup.forEach((move) => { move.stresses = ['hip']; });
    }, 'Warm-up has no move left'],
    ['an unknown recovery exercise', (d) => { d.rules.schedule.recoveryExercises = ['nap']; }, 'unknown exercise "nap"'],
    ['a misspelled field', (d) => { Object.assign(d.nodes[0]!, { levle: 1 }); }, 'levle'],
  ])('reports %s', (_name, breakIt, message) => expect(problemsAfter(breakIt)).toContain(message));
});

describe('Injury reach table (handoff section 5)', () => {
  /** Highest level reachable in each branch, with no gear. */
  function reach(injuries: string[], limits: string[]): number[] {
    const open = new Set<string>();
    for (const skill of [...data.nodes].sort((a, b) => a.level - b.level)) {
      const player = { injuries, limits, gear: [], switchedOff: [] };
      const unlocked = skill.requires.every((id) => open.has(id));
      if (unlocked && skill.options.some((option) => isAvailable(option, player))) open.add(skill.id);
    }
    return data.branches.map((branch) =>
      Math.max(0, ...data.nodes.filter((s) => s.branch === branch.id && open.has(s.id)).map((s) => s.level)),
    );
  }

  test.each<[string, string[], string[], number[]]>([
    ['none', [], [], [4, 3, 4, 4, 4, 4]],
    ['neck', ['neck'], [], [4, 3, 4, 4, 4, 2]],
    ['shoulder', ['shoulder'], [], [0, 0, 4, 1, 4, 4]],
    ['elbow', ['elbow'], [], [0, 3, 4, 4, 4, 4]],
    ['wrist', ['wrist'], [], [0, 3, 4, 4, 4, 4]],
    ['lower back', ['lower_back'], [], [3, 2, 4, 0, 4, 2]],
    ['hip', ['hip'], [], [4, 3, 0, 2, 2, 1]],
    ['knee', ['knee'], [], [4, 3, 4, 4, 3, 4]],
    ['ankle', ['ankle'], [], [4, 3, 2, 4, 3, 4]],
    ['no jumping', [], ['no_impact'], [4, 3, 4, 4, 4, 4]],
    ['no floor', [], ['no_floor'], [4, 3, 4, 1, 4, 4]],
  ])('%s', (_name, injuries, limits, expected) => expect(reach(injuries, limits)).toEqual(expected));
});
