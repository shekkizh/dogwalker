import { createTown, type Town } from './town-state';
import { BACKUP_KEY, RESTORE_BACKUP_KEY, SAVE_KEY } from './storage';
import { RESET_KEY, POSITION_PREFIX, VISIT_KEY } from './save-keys';

export function resetTownSave(storage: Storage | null, previous: Town) {
  if (!storage) return null;
  const next = createTown(Date.now());
  next.generation = previous.generation + 1;
  next.revision = previous.revision + 1;
  const positions: string[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(POSITION_PREFIX)) positions.push(key);
    }
    const oldReset = storage.getItem(RESET_KEY);
    storage.setItem(RESET_KEY, String(next.generation));
    try {
      storage.setItem(SAVE_KEY, JSON.stringify(next));
    } catch {
      if (oldReset === null) storage.removeItem(RESET_KEY);
      else storage.setItem(RESET_KEY, oldReset);
      return null;
    }
    for (const key of [BACKUP_KEY, RESTORE_BACKUP_KEY, VISIT_KEY, ...positions])
      storage.removeItem(key);
    return next;
  } catch {
    return null;
  }
}
