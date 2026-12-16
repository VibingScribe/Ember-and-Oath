/**
 * Checks saved data before the app trusts it, whether it comes from the phone or
 * from a backup file. Upgrade steps for older saves belong here.
 */
import { lookUpExercise, lookUpMove } from '../engine/library.ts';
import { gameData } from './gameData.ts';
import { SAVE_VERSION, saveSchema, type SaveData, type Session } from './saveSchema.ts';

export type ReadResult = { ok: true; save: SaveData } | { ok: false; message: string };

/** Returns a save that is safe to use, or a plain-English reason why it is not. */
export function readSave(raw: unknown): ReadResult {
  const version = (raw as { saveVersion?: unknown } | null)?.saveVersion;
  if (typeof version === 'number' && version > SAVE_VERSION) {
    return { ok: false, message: 'This save was made by a newer version of the app. Close the app, open it again, then retry.' };
  }
  const parsed = saveSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: 'This save is damaged or incomplete, so it was not used.' };
  const save = parsed.data;
  return { ok: true, save: { ...save, session: save.session && isPlayable(save.session) ? save.session : null } };
}

/** False if an update removed an exercise or move that an unfinished session needs. */
function isPlayable(session: Session): boolean {
  return (
    session.steps.every((step) => lookUpExercise(gameData, step.exerciseId)) &&
    [...session.warmup, ...session.cooldown].every((id) => lookUpMove(gameData, id))
  );
}
