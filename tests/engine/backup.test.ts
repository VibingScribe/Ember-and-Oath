/** Backup files: everything comes back, and a bad file is refused with a clear reason. */
import { describe, expect, test } from 'vitest';
import { makeBackup, readBackup } from '../../src/data/backup.ts';
import { readSave } from '../../src/data/readSave.ts';
import type { SaveData } from '../../src/data/saveSchema.ts';
import { planTraining } from '../../src/engine/planner.ts';
import { backupIsDue, createSave } from '../../src/engine/saveChanges.ts';
import { startSession } from '../../src/engine/session.ts';
import { gameData } from '../../src/data/gameData.ts';
import { context, logged, MONDAY, player, TUESDAY } from './helpers.ts';

/** A player with a log entry, an answer about soreness, and a session in progress. */
function usedSave(): SaveData {
  const profile = player({ name: 'Wren', injuries: ['knee'], gear: ['band'], switchedOff: ['wall-pushup'] });
  return {
    ...createSave(profile, MONDAY),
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
    ['a backup with missing parts', '{"app":"ember-and-oath","save":{"saveVersion":2}}', 'damaged'],
    ['an old backup with missing parts', '{"app":"ember-and-oath","save":{"saveVersion":1}}', 'damaged'],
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

describe('A save from Milestone 1', () => {
  /** A step exactly as version 1 stored it. */
  const oldStep = (exerciseId: string, amount: number, effort: string | null, results = [amount, amount]) => ({
    exerciseId, sets: 2, amount, results, effort, status: effort ? 'done' : 'todo',
  });
  const oldEvent = (day: string, steps: unknown[]) => ({
    id: Date.parse(day), day, endedAt: Date.parse(day) + 1, kind: 'training', type: 'strength', sore: [], painReported: false, steps,
  });
  const { progress: _progress, ...rest } = createSave(player({ name: 'Wren', injuries: ['knee'] }), MONDAY);
  const old = {
    ...rest,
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
    expect(readSave(result.save)).toEqual({ ok: true, upgraded: false, save: result.save });
  });

  test('can also be restored from an old backup file', () => {
    const file = JSON.stringify({ app: 'ember-and-oath', backupDay: MONDAY, save: { ...old, session: null } });
    expect(readBackup(file)).toMatchObject({ ok: true, save: { saveVersion: 2, profile: { name: 'Wren' } } });
  });
});
