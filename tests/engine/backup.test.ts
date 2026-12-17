/** Backup files: everything comes back, and a bad file is refused with a clear reason. */
import { describe, expect, test } from 'vitest';
import { makeBackup, readBackup } from '../../src/data/backup.ts';
import { readSave } from '../../src/data/readSave.ts';
import type { SaveData } from '../../src/data/saveSchema.ts';
import { planTraining } from '../../src/engine/planner.ts';
import { totalOf } from '../../src/engine/rewards.ts';
import { backupIsDue, createSave, startDay } from '../../src/engine/saveChanges.ts';
import { startSession } from '../../src/engine/session.ts';
import { gameData } from '../../src/data/gameData.ts';
import { addDays } from '../../src/engine/days.ts';
import { context, logged, MONDAY, player, rollOf, TUESDAY } from './helpers.ts';

/** A player with a log entry, an answer about soreness, and a session in progress. */
function usedSave(): SaveData {
  const profile = player({ name: 'Wren', injuries: ['knee'], gear: ['band'], switchedOff: ['wall-pushup'] });
  return {
    ...createSave(gameData, profile, MONDAY),
    events: [logged(MONDAY, 'strength', ['glute-bridge'])],
    checkIn: { day: MONDAY, sore: ['hip'] },
    session: startSession(planTraining(context({ profile })).plan!, MONDAY, [], 1),
  };
}

describe('Backup', () => {
  test('restores everything except the session in progress', () => {
    const save = usedSave();
    const result = readBackup(makeBackup(save, TUESDAY));
    expect(result).toEqual({ ok: true, upgraded: false, save: { ...save, lastBackupDay: TUESDAY, checkIn: null, session: null } });
  });

  test.each([
    ['text that is not a backup', 'hello', 'not an Ember & Oath backup'],
    ['an empty file', '', 'not an Ember & Oath backup'],
    ['another app’s file', '{"app":"other","save":{}}', 'not an Ember & Oath backup'],
    ['the word null', 'null', 'not an Ember & Oath backup'],
    ['a backup with missing parts', '{"app":"ember-and-oath","save":{"saveVersion":3}}', 'damaged'],
    ['an old backup with missing parts', '{"app":"ember-and-oath","save":{"saveVersion":1}}', 'damaged'],
    ['a Milestone 2 backup with missing parts', '{"app":"ember-and-oath","save":{"saveVersion":2}}', 'damaged'],
    ['a backup with no save', '{"app":"ember-and-oath"}', 'damaged'],
    ['a backup from a newer app', '{"app":"ember-and-oath","save":{"saveVersion":99}}', 'newer version'],
  ])('refuses %s', (_name, text, reason) => {
    const result = readBackup(text);
    expect(result.ok ? '' : result.message).toContain(reason);
  });

  test('refuses values the app could never have made', () => {
    const save = usedSave();
    expect(readSave({ ...save, profile: { ...save.profile, days: 9 } }).ok).toBe(false);
    expect(readSave({ ...save, createdDay: 'yesterday' }).ok).toBe(false);
  });
});

test('the phone’s own save keeps the session in progress, unless an update removed its exercise', () => {
  const save = usedSave();
  expect(readSave(structuredClone(save))).toEqual({ ok: true, upgraded: false, save });
  const broken = structuredClone(save);
  broken.session!.steps[0]!.exerciseId = 'removed-exercise';
  expect(readSave(broken)).toMatchObject({ ok: true, save: { session: null } });
});

test('a backup reminder appears after four weeks, once there is something to lose', () => {
  const save = usedSave();
  expect(backupIsDue(gameData, save, '2027-01-10')).toBe(false);
  expect(backupIsDue(gameData, save, '2027-01-11')).toBe(true);
  expect(backupIsDue(gameData, { ...save, events: [] }, '2027-01-11')).toBe(false);
  expect(backupIsDue(gameData, { ...save, lastBackupDay: '2027-01-10' }, '2027-01-11')).toBe(false);
});

/** The parts of a new save that versions 1 and 2 shared. */
function beforeRewards(profile: SaveData['profile']) {
  return { createdDay: MONDAY, lastBackupDay: null, profile, weeks: [{ start: MONDAY, goal: 3 }], checkIn: null, session: null };
}

describe('A save from Milestone 2', () => {
  /** Wall push-up and Sit-to-stand on Monday, then better numbers and a mastered skill on Wednesday, plus a second session that day. */
  const step = (exerciseId: string, amount: number) => ({
    exerciseId, sets: 2, amount, results: [amount, amount], effort: 'right', goodForm: true, trial: false, status: 'done',
  });
  const event = (day: string, hour: number, kind: string, steps: unknown[]) => {
    const id = Date.parse(`${day}T${hour}:00:00Z`);
    return { id, day, endedAt: id + 1, kind, type: 'strength', sore: [], painReported: false, steps };
  };
  const old = {
    ...beforeRewards(player({ name: 'Wren' })),
    saveVersion: 2,
    progress: { exercises: { 'wall-pushup': { target: 14, misses: 0, goalDays: [MONDAY, '2026-12-16'] } }, mastered: { 'push-1': '2026-12-16' }, picked: {} },
    events: [
      event('2026-12-16', 18, 'training', [step('wall-pushup', 14)]),
      event(MONDAY, 18, 'training', [step('wall-pushup', 8), step('sit-to-stand', 8)]),
      event('2026-12-16', 20, 'training', [step('sit-to-stand', 10)]),
      event('2026-12-17', 18, 'short', [step('glute-bridge', 8)]),
    ],
  };

  test('is paid for the training already done, by the same rules, and shows it once in Camp', () => {
    const result = readSave(old);
    if (!result.ok) throw new Error(result.message);
    const { save } = result;
    expect(save.progress).toEqual(old.progress);
    expect(save.events.map((entry) => entry.rewards.map((reward) => reward.reason))).toEqual([
      ['training'], ['training', 'best', 'mastery'], [], ['short'],
    ]);
    expect(save.wallet).toMatchObject({ xp: 120 + 120 + 10 + 150 + 50, tokens: 2 });
    expect(save.wallet.items).toHaveLength(2);
    expect(totalOf(save.news).xp).toBe(save.wallet.xp);
    // Three days of training met the goal, so opening the app also closes the week.
    const opened = startDay(gameData, save, '2026-12-18', 0, rollOf(1));
    expect(opened.weeks[0]!.result).toBe('success');
    expect(opened.streak.current).toBe(1);
    expect(readSave(opened)).toEqual({ ok: true, upgraded: false, save: opened });
  });

  test('settles weeks that passed before the update, including ones when the app stayed closed', () => {
    const result = readSave(old);
    if (!result.ok) throw new Error(result.message);
    const opened = startDay(gameData, result.save, addDays(MONDAY, 22), 0, rollOf(1));
    expect(opened.weeks.map((week) => week.result)).toEqual(['success', 'missed', 'missed', null]);
  });
});

describe('A save from Milestone 1', () => {
  /** A step exactly as version 1 stored it. */
  const oldStep = (exerciseId: string, amount: number, effort: string | null, results = [amount, amount]) => ({
    exerciseId, sets: 2, amount, results, effort, status: effort ? 'done' : 'todo',
  });
  const oldEvent = (day: string, steps: unknown[]) => ({
    id: Date.parse(day), day, endedAt: Date.parse(day) + 1, kind: 'training', type: 'strength', sore: [], painReported: false, steps,
  });
  const old = {
    ...beforeRewards(player({ name: 'Wren', injuries: ['knee'] })),
    saveVersion: 1,
    events: [
      oldEvent('2026-12-14', [oldStep('wall-pushup', 8, 'easy'), oldStep('glute-bridge', 8, 'right')]),
      oldEvent('2026-12-16', [oldStep('wall-pushup', 8, 'right'), oldStep('heel-tap', 6, 'hard')]),
    ],
    session: {
      day: '2026-12-18', startedAt: 5, kind: 'training', type: 'strength', sore: [], stage: 'exercises',
      warmup: ['warm-breathing'], cooldown: ['cool-breathing'], moveIndex: 0, steps: [oldStep('wall-pushup', 8, null, [8])],
      timer: null, notice: null, painReported: false,
    },
  };

  test('opens with everything kept, and the last answer for each exercise moves its target one time', () => {
    const result = readSave(old);
    if (!result.ok) throw new Error(result.message);
    expect(result.upgraded).toBe(true);
    expect(result.save.profile).toEqual(old.profile);
    expect(result.save.events).toHaveLength(2);
    expect(result.save.session?.steps[0]).toMatchObject({ results: [8], trial: false, goodForm: null });
    const targets = Object.entries(result.save.progress.exercises).map(([id, { target }]) => [id, target]);
    expect(Object.fromEntries(targets)).toEqual({ 'wall-pushup': 10, 'glute-bridge': 10, 'heel-tap': 6 });
    expect(result.save.wallet).toMatchObject({ xp: 240, embers: 20 });
    expect(readSave(result.save)).toEqual({ ok: true, upgraded: false, save: result.save });
  });

  test('can also be restored from an old backup file', () => {
    const file = JSON.stringify({ app: 'ember-and-oath', backupDay: MONDAY, save: { ...old, session: null } });
    expect(readBackup(file)).toMatchObject({ ok: true, save: { saveVersion: 3, profile: { name: 'Wren' } } });
  });
});
