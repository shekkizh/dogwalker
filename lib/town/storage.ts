import { decodeTown, type Town } from './simulation';

export const SAVE_KEY = 'willowbrook-town-v1';
const BACKUP_KEY = SAVE_KEY + '-previous';
export const RESTORE_BACKUP_KEY = SAVE_KEY + '-before-restore';
export const STORAGE_WARNING =
  'Storage is unavailable. Export your town in Settings before leaving this page.';
export const CONFLICT_WARNING =
  'Another tab saved a different town. Export this page in Settings, then reload to open the saved town. You can import your exported file after reloading.';

export function saveDiverged(base: Town | null, saved: Town | null) {
  return (
    base?.revision !== saved?.revision || base?.generation !== saved?.generation
  );
}

export function readSave(storage: Storage | null) {
  if (!storage) return { town: null, warning: STORAGE_WARNING };
  try {
    const raw = storage.getItem(SAVE_KEY);
    const town = decodeTown(raw);
    if (town) return { town, warning: '' };
    const rolling = decodeTown(storage.getItem(BACKUP_KEY));
    const restored = decodeTown(storage.getItem(RESTORE_BACKUP_KEY));
    const backup =
      rolling && restored
        ? rolling.revision >= restored.revision
          ? rolling
          : restored
        : (rolling ?? restored);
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

export function replaceTownSave(
  storage: Storage | null,
  previous: Town,
  incoming: Town,
): Town | null {
  if (!storage) return null;
  const next: Town = {
    ...incoming,
    revision: previous.revision + 1,
    generation: previous.generation + 1,
    pendingWalks: [],
  };
  try {
    const oldBackup = storage.getItem(RESTORE_BACKUP_KEY);
    const encoded = JSON.stringify(next);
    storage.setItem(RESTORE_BACKUP_KEY, JSON.stringify(previous));
    try {
      storage.setItem(SAVE_KEY, encoded);
    } catch {
      // The primary write is atomic. Put the backup key back, too, when
      // both snapshots won't fit together.
      if (oldBackup === null) storage.removeItem(RESTORE_BACKUP_KEY);
      else storage.setItem(RESTORE_BACKUP_KEY, oldBackup);
      return null;
    }
    return next;
  } catch {
    return null;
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
