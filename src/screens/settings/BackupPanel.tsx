/** Saves a backup file, and restores one after showing what is in it. */
import { useRef, useState } from 'react';
import { Sheet } from '../../components/controls.tsx';
import { readToday } from '../../components/hooks.ts';
import { handOverBackup, makeBackup, readBackup } from '../../data/backup.ts';
import type { SaveData } from '../../data/saveSchema.ts';
import { changeSave, replaceSave } from '../../data/store.ts';

/** Makes a backup file and notes the day, so the reminder knows when the next one is due. */
export function SaveBackupButton({ save }: { save: SaveData }) {
  const [message, setMessage] = useState('');
  const saveBackup = async () => {
    const today = readToday();
    if (await handOverBackup(makeBackup(save, today), today)) {
      changeSave((current) => ({ ...current, lastBackupDay: today }));
      setMessage('✓ Backup file handed over. Check that it is where you chose to save it.');
    } else {
      setMessage('No backup was saved.');
    }
  };
  return (
    <>
      <button type="button" onClick={() => void saveBackup()}>
        Save a backup
      </button>
      <p role="status">{message}</p>
    </>
  );
}

/** Reads a chosen file, then asks before it replaces anything. */
export function RestoreBackupButton({ replacesExisting }: { replacesExisting: boolean }) {
  const picker = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<SaveData | null>(null);
  const [message, setMessage] = useState('');

  const openFile = async (file: File | undefined) => {
    if (!file) return;
    const result = readBackup(await file.text().catch(() => ''));
    setMessage(result.ok ? '' : result.message);
    setFound(result.ok ? result.save : null);
  };

  /** Swaps in the backup. If the phone cannot store it, everything stays as it was. */
  const restore = async (save: SaveData) => {
    setFound(null);
    const stored = await replaceSave(save);
    setMessage(stored ? '✓ Backup restored.' : 'The phone could not store this backup, so nothing was changed. Free some space and try again.');
  };

  return (
    <>
      <input
        ref={picker}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="Backup file"
        onChange={(event) => {
          void openFile(event.target.files?.[0]);
          event.target.value = ''; // lets the same file be chosen again
        }}
      />
      <button type="button" onClick={() => picker.current?.click()}>
        Restore a backup
      </button>
      <p role="status">{message}</p>
      {found && (
        <Sheet title="Restore this backup?" onClose={() => setFound(null)}>
          <p>
            {found.profile.name || 'A traveler'}, with {found.events.length}{' '}
            {found.events.length === 1 ? 'session' : 'sessions'} logged. Saved on {found.lastBackupDay}.
          </p>
          {replacesExisting && <p className="note">This replaces everything in the app on this phone now.</p>}
          <div className="button-stack">
            <button
              type="button"
              className="primary"
              onClick={() => void restore(found)}
            >
              Restore
            </button>
            <button type="button" onClick={() => setFound(null)}>
              Cancel
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
