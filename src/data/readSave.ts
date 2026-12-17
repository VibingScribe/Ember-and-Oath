/**
 * Checks saved data before the app trusts it, whether it comes from the phone or
 * from a backup file. Older saves are upgraded first (see upgradeSave.ts).
 */
import { lookUpExercise, lookUpMove } from '../engine/library.ts';
import { gameData } from './gameData.ts';
import { SAVE_VERSION, saveSchema, type SaveData, type Session } from './saveSchema.ts';
import { creditEarlierTraining, creditFirstSessions, upgradeSave } from './upgradeSave.ts';

/** `upgraded` means the stored copy is in an older format and should be written again in full. */
export type ReadResult = { ok: true; save: SaveData; upgraded: boolean } | { ok: false; message: string };

/** Returns a save that is safe to use, or a plain-English reason why it is not. */
export function readSave(raw: unknown): ReadResult {
  const version = (raw as { saveVersion?: unknown } | null)?.saveVersion;
  if (typeof version === 'number' && version > SAVE_VERSION) {
    return { ok: false, message: 'This save was made by a newer version of the app. Close the app, open it again, then retry.' };
  }
  const upgraded = version !== SAVE_VERSION;
  let save = parse(raw);
  if (!save) return { ok: false, message: 'This save is damaged or incomplete, so it was not used.' };
  const session = save.session && isPlayable(save.session) ? save.session : null;
  save = { ...save, session };
  if (version === 1) save = { ...save, progress: creditFirstSessions(save) };
  if (version === 1 || version === 2) save = creditEarlierTraining(save, Math.random);
  return { ok: true, upgraded, save };
}

/** Upgrades and checks a save. Returns null if any part of it is missing or makes no sense. */
function parse(raw: unknown): SaveData | null {
  try {
    const parsed = saveSchema.safeParse(upgradeSave(raw as Record<string, unknown>));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** False if an update removed an exercise or move that an unfinished session needs. */
function isPlayable(session: Session): boolean {
  return (
    session.steps.every((step) => lookUpExercise(gameData, step.exerciseId)) &&
    [...session.warmup, ...session.cooldown].every((id) => lookUpMove(gameData, id))
  );
}
