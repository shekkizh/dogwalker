export const RESET_KEY = 'willowbrook-last-reset';
export const POSITION_PREFIX = 'willowbrook-maya:';
export const VISIT_KEY = 'willowbrook-last-visit';
export const GUIDE_KEY = 'willowbrook-current-guide';

export interface SaveBoundary {
  epoch: number;
  generation: number;
  revision: number;
  openedAt: number;
}

const initial: SaveBoundary = {
  epoch: 0,
  generation: 0,
  revision: 0,
  openedAt: 0,
};
const knownEpoch = new WeakMap<Storage, number>();
export const resetKey = (epoch: number) => RESET_KEY + ':' + epoch;

// Each committed reset adds a boundary. An older suspended tab can finish
// publishing its own boundary, but cannot move the latest one backwards.
export function saveBoundary(storage: Storage | null): SaveBoundary {
  if (!storage) return initial;
  let epoch = knownEpoch.get(storage) ?? 0;
  let raw = epoch ? storage.getItem(resetKey(epoch)) : null;
  if (!raw) epoch = 0;
  let next: string | null;
  while ((next = storage.getItem(resetKey(epoch + 1))) !== null) {
    raw = next;
    epoch++;
  }
  knownEpoch.set(storage, epoch);
  if (raw !== null) {
    try {
      const seed = JSON.parse(raw) as SaveBoundary;
      if (
        [seed.generation, seed.revision, seed.openedAt].every(
          (value) => Number.isSafeInteger(value) && value >= 0,
        )
      )
        return { ...seed, epoch };
    } catch {
      // A damaged seed still marks this namespace as newer than retired saves.
    }
    return { ...initial, epoch, generation: epoch };
  }
  // The original reset implementation kept a generation floor on the raw save.
  const generation = Number(storage.getItem(RESET_KEY));
  return generation > 0 && Number.isSafeInteger(generation)
    ? { ...initial, generation }
    : initial;
}

export function resetGeneration(storage: Storage | null) {
  try {
    return saveBoundary(storage).generation;
  } catch {
    return 0;
  }
}

export function wasReset(storage: Storage | null, generation: number) {
  return resetGeneration(storage) > generation;
}
