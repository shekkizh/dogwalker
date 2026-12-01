import { decodeTown, type Town } from './simulation';

export const SAVE_KEY = 'willowbrook-town-v1';
const BACKUP_KEY = SAVE_KEY + '-previous';
export const STORAGE_WARNING =
  'Town storage is unavailable. Progress is held in this tab.';

export function readSave(storage: Storage | null) {
  if (!storage) return { town: null, warning: STORAGE_WARNING };
  try {
    const raw = storage.getItem(SAVE_KEY);
    const town = decodeTown(raw);
    if (town) return { town, warning: '' };
    const backup = decodeTown(storage.getItem(BACKUP_KEY));
    if (backup)
      return { town: backup, warning: 'Restored your previous town save.' };
    return {
      town: null,
      warning: raw
        ? 'The town save could not be read. A fresh town is ready.'
        : '',
    };
  } catch {
    return { town: null, warning: STORAGE_WARNING };
  }
}

export function writeSave(
  storage: Storage | null,
  previous: Town | null,
  next: Town,
) {
  if (!storage) return false;
  try {
    // Replace the primary atomically. A full quota may still allow replacing an
    // existing key, so a backup failure must not stop the primary save.
    if (previous) {
      try {
        storage.setItem(BACKUP_KEY, JSON.stringify(previous));
      } catch {
        /* Primary save takes precedence when storage is nearly full. */
      }
    }
    const encoded = JSON.stringify(next);
    try {
      storage.setItem(SAVE_KEY, encoded);
    } catch {
      // A growing town may fit by itself but not beside its backup.
      // Keep the backup if it is the only recoverable local copy.
      if (!decodeTown(storage.getItem(SAVE_KEY))) return false;
      storage.removeItem(BACKUP_KEY);
      storage.setItem(SAVE_KEY, encoded);
    }
    return true;
  } catch {
    return false;
  }
}

export async function withSaveLock<T>(work: () => T): Promise<T> {
  let started = false;
  try {
    if (navigator.locks) {
      return await navigator.locks.request(SAVE_KEY, () => {
        started = true;
        return work();
      });
    }
  } catch (error) {
    if (started) throw error;
    // Restricted embedding contexts may deny Web Locks independently of storage.
  }
  return work();
}
