/**
 * Backup files: making one, handing it to the player, and reading one back.
 * The file goes only where the player chooses to save it. The app never sends it.
 */
import type { Day } from '../engine/days.ts';
import { readSave, type ReadResult } from './readSave.ts';
import type { SaveData } from './saveSchema.ts';

const APP_ID = 'ember-and-oath';

/** The text of a backup file. A session in progress is left out, because it belongs to this moment. */
export function makeBackup(save: SaveData, today: Day): string {
  const copy: SaveData = { ...save, lastBackupDay: today, checkIn: null, session: null };
  return JSON.stringify({ app: APP_ID, backupDay: today, save: copy }, null, 2);
}

/** Reads a backup file. Nothing is changed on the phone until the player confirms. */
export function readBackup(text: string): ReadResult {
  let file: { app?: unknown; save?: unknown } | null;
  try {
    file = JSON.parse(text);
  } catch {
    file = null;
  }
  if (file?.app !== APP_ID) return { ok: false, message: 'That file is not an Ember & Oath backup.' };
  return readSave(file.save);
}

/**
 * Opens the iPhone share sheet so the player can choose "Save to Files". Where
 * sharing files is not supported, the browser downloads the file instead.
 * Returns false when the player closes the share sheet without saving.
 */
export async function handOverBackup(text: string, today: Day): Promise<boolean> {
  const file = new File([text], `${APP_ID}-backup-${today}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false;
      // Any other failure falls through to a normal download.
    }
  }
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement('a'), { href: url, download: file.name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
