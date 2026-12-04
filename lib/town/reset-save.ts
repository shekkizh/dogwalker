import { createTown, type Town } from './town-state';
import {
  POSITION_PREFIX,
  VISIT_KEY,
  resetKey,
  saveBoundary,
  type SaveBoundary,
} from './save-keys';

// Old game tabs can still write their raw save keys after this version resets.
export function retireKey(
  storage: Storage,
  key: string,
  epoch: number,
  generation: number,
) {
  const save =
    /^willowbrook-town-v1(?::(\d+))?(?:-previous|-before-restore)?$/.exec(key);
  if (save && Number(save[1] ?? 0) < epoch) storage.removeItem(key);
  if (
    key.startsWith(POSITION_PREFIX) &&
    Number(key.slice(POSITION_PREFIX.length).split(':')[0]) < generation
  )
    storage.removeItem(key);
}

export function retireOldSaves(
  storage: Storage,
  epoch: number,
  generation: number,
) {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key) keys.push(key);
  }
  for (const key of keys) retireKey(storage, key, epoch, generation);
  const visit = storage.getItem(VISIT_KEY);
  if (visit) {
    let visitGeneration = -1;
    try {
      visitGeneration = JSON.parse(visit)?.generation ?? -1;
    } catch {
      /* Retire an invalid marker. */
    }
    if (visitGeneration < generation) storage.removeItem(VISIT_KEY);
  }
}

export function resetTownSave(
  storage: Storage | null,
  previous: Town,
  snapshot?: SaveBoundary,
) {
  if (!storage) return null;
  try {
    const boundary = snapshot ?? saveBoundary(storage);
    if (
      (!snapshot && previous.generation < boundary.generation) ||
      saveBoundary(storage).epoch !== boundary.epoch
    )
      return null;
    const openedAt = Date.now();
    const next = createTown(openedAt);
    next.generation = previous.generation + 1;
    next.revision = previous.revision + 1;

    // The seed and the switch to its namespace are one atomic localStorage write.
    // A simultaneous confirmation from the same snapshot can replace this seed
    // but never the primary or either recovery copy of a town already being played.
    storage.setItem(
      resetKey(boundary.epoch + 1),
      JSON.stringify({
        generation: next.generation,
        revision: next.revision,
        openedAt,
      }),
    );

    try {
      retireOldSaves(storage, boundary.epoch + 1, next.generation);
    } catch {
      // Publication succeeded. Mounting the fresh town retries retired-key cleanup.
    }
    return next;
  } catch {
    return null;
  }
}
