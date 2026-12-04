import { createTown, decodeTown, type Town } from './town-state';
import { saveBoundary, type SaveBoundary } from './save-keys';

export const SAVE_KEY = 'willowbrook-town-v1';
export const BACKUP_KEY = SAVE_KEY + '-previous';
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

export function primaryKey(epoch: number) {
  return epoch ? SAVE_KEY + ':' + epoch : SAVE_KEY;
}

export function readPreviousTown(storage: Storage | null) {
  if (!storage) return null;
  const boundary = saveBoundary(storage);
  const raw = storage.getItem(primaryKey(boundary.epoch) + '-before-restore');
  return !boundary.epoch &&
    boundary.generation &&
    (decodeTown(raw)?.generation ?? -1) < boundary.generation
    ? null
    : raw;
}

export function readSave(storage: Storage | null, snapshot?: SaveBoundary) {
  if (!storage) return { town: null, warning: STORAGE_WARNING };
  try {
    const boundary = snapshot ?? saveBoundary(storage);
    const key = primaryKey(boundary.epoch);
    const raw = storage.getItem(key);
    const eligible = (value: string | null) => {
      const town = decodeTown(value);
      return town && (boundary.epoch || town.generation >= boundary.generation)
        ? town
        : null;
    };
    const town = eligible(raw);
    if (town) return { town, warning: '' };
    const rolling = eligible(storage.getItem(key + '-previous'));
    const restored = eligible(storage.getItem(key + '-before-restore'));
    const backup =
      rolling && restored
        ? rolling.revision >= restored.revision
          ? rolling
          : restored
        : (rolling ?? restored);
    if (backup)
      return { town: backup, warning: 'Restored your previous town save.' };
    if (boundary.epoch) {
      const fresh = createTown(boundary.openedAt);
      fresh.generation = boundary.generation;
      fresh.revision = boundary.revision;
      return {
        town: fresh,
        warning: raw
          ? 'The town save could not be read. A fresh town is ready.'
          : '',
      };
    }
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
  snapshot?: SaveBoundary,
): Town | null {
  if (!storage) return null;
  const next: Town = {
    ...incoming,
    revision: previous.revision + 1,
    generation: previous.generation + 1,
  };
  try {
    const boundary = snapshot ?? saveBoundary(storage);
    if (!snapshot && previous.generation < boundary.generation) return null;
    const key = primaryKey(boundary.epoch);
    const backupKey = key + '-before-restore';
    const oldBackup = storage.getItem(backupKey);
    const encoded = JSON.stringify(next);
    storage.setItem(backupKey, JSON.stringify(previous));
    try {
      storage.setItem(key, encoded);
    } catch {
      // The primary write is atomic. Put the backup key back, too, when
      // both snapshots won't fit together.
      if (oldBackup === null) storage.removeItem(backupKey);
      else storage.setItem(backupKey, oldBackup);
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
  snapshot?: SaveBoundary,
) {
  if (!storage) return false;
  try {
    const boundary = snapshot ?? saveBoundary(storage);
    if (!snapshot && (previous ?? next).generation < boundary.generation)
      return false;
    const key = primaryKey(boundary.epoch);
    const backupKey = key + '-previous';
    // Replace the primary atomically. A full quota may still allow replacing an
    // existing key, so a backup failure must not stop the primary save.
    if (previous) {
      try {
        storage.setItem(backupKey, JSON.stringify(previous));
      } catch {
        /* Primary save takes precedence when storage is nearly full. */
      }
    }
    const encoded = JSON.stringify(next);
    try {
      storage.setItem(key, encoded);
    } catch {
      // A growing town may fit by itself but not beside its backup.
      // Keep the backup if it is the only recoverable local copy.
      const hasResetSeed =
        boundary.epoch > 0 &&
        previous?.revision === boundary.revision &&
        previous.generation === boundary.generation;
      if (!hasResetSeed && !decodeTown(storage.getItem(key))) return false;
      storage.removeItem(backupKey);
      storage.setItem(key, encoded);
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
