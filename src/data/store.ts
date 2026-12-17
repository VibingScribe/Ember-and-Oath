/**
 * Holds the save while the app is open, and writes every change to the phone.
 * Screens read it with `useStore` and change it with `changeSave`.
 */
import { useSyncExternalStore } from 'react';
import { loadRaw, writeSave } from './database.ts';
import { readSave } from './readSave.ts';
import type { SaveData } from './saveSchema.ts';

export interface StoreState {
  status: 'loading' | 'ready' | 'broken';
  /** Null until the player has finished first launch. */
  save: SaveData | null;
  /** True once the latest change is on the phone. */
  saved: boolean;
  /** True when the last change could not be written to the phone. */
  saveFailed: boolean;
  /** Why the save could not be opened. */
  problem: string | null;
}

const RETRY_MS = 5_000;

let state: StoreState = { status: 'loading', save: null, saved: true, saveFailed: false, problem: null };
/** The last version known to be on the phone. Later writes add whatever is missing from it. */
let written: SaveData | null = null;
let queue: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

/** Updates what the screens see. */
function publish(changes: Partial<StoreState>): void {
  state = { ...state, ...changes };
  for (const listener of listeners) listener();
}

/** Opens the save from the phone. A save that fails its checks is left untouched, so it can still be rescued. */
export async function loadStore(): Promise<void> {
  try {
    const raw = await loadRaw();
    if (raw === null) return publish({ status: 'ready' });
    const result = readSave(raw);
    if (!result.ok) return publish({ status: 'broken', problem: result.message });
    publish({ status: 'ready', save: result.save });
    // An upgraded save is written again in full, so old and new formats are never mixed on the phone.
    if (result.upgraded) persist();
    else written = result.save;
  } catch {
    publish({ status: 'broken', problem: 'The phone could not open your save. Close the app and open it again.' });
  }
}

/** Writes the newest save after any write already under way. A failure is shown and tried again shortly. */
function persist(): void {
  queue = queue.then(async () => {
    const { save } = state;
    if (!save || save === written) return;
    try {
      await writeSave(save, written);
      written = save;
      publish({ saved: state.save === save, saveFailed: false });
    } catch {
      publish({ saveFailed: true });
      setTimeout(persist, RETRY_MS);
    }
  });
}

/** Applies a change to the save and writes it to the phone. */
export function changeSave(change: (save: SaveData) => SaveData): void {
  if (!state.save) return;
  const next = change(state.save);
  if (next === state.save) return;
  publish({ save: next, saved: false });
  persist();
}

/**
 * Starts a new save, or replaces everything with a restored backup. The screens
 * change only once it is safely on the phone. Returns false, with nothing
 * changed, if the phone could not store it.
 */
export function replaceSave(save: SaveData): Promise<boolean> {
  const result = queue.then(async () => {
    try {
      await writeSave(save, null);
    } catch {
      return false;
    }
    written = save;
    publish({ status: 'ready', save, saved: true, saveFailed: false, problem: null });
    return true;
  });
  queue = result.then(() => undefined);
  return result;
}

/** Gives a screen the current state, and redraws it when anything changes. */
export function useStore(): StoreState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}
