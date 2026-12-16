/**
 * Stores the save in the phone's own database (IndexedDB, through Dexie).
 * The log of sessions has its own table, so saving after each tap stays quick
 * however long the player has been training.
 */
import { Dexie, type Table } from 'dexie';
import type { SaveData, SessionEvent } from './saveSchema.ts';

const ROW_ID = 'player';

type MainRow = Omit<SaveData, 'events'> & { id: string };

const database = new Dexie('ember-and-oath') as Dexie & {
  main: Table<MainRow, string>;
  events: Table<SessionEvent, number>;
};
database.version(1).stores({ main: 'id', events: 'id' });

/** Reads everything, or returns null for a new player. The result still has to be checked with readSave. */
export async function loadRaw(): Promise<unknown> {
  return database.transaction('r', database.main, database.events, async () => {
    const row = await database.main.get(ROW_ID);
    return row ? { ...row, events: await database.events.toArray() } : null;
  });
}

/**
 * Writes the save in one go, so it is never half finished. Only events that are
 * new since the last write are added. With no earlier save, everything is replaced.
 */
export async function writeSave(save: SaveData, previous: SaveData | null): Promise<void> {
  const { events, ...main } = save;
  await database.transaction('rw', database.main, database.events, async () => {
    if (!previous) await database.events.clear();
    if (events !== previous?.events) {
      const known = new Set(previous?.events.map((event) => event.id));
      await database.events.bulkPut(events.filter((event) => !known.has(event.id)));
    }
    await database.main.put({ ...main, id: ROW_ID });
  });
}

/** Asks the phone not to clear the save when space runs low. It may refuse, so backups still matter. */
export async function askToKeepData(): Promise<void> {
  await navigator.storage?.persist?.().catch(() => false);
}
