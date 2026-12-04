export const RESET_KEY = 'willowbrook-last-reset';
export const POSITION_PREFIX = 'willowbrook-maya:';
export const VISIT_KEY = 'willowbrook-last-visit';
export const GUIDE_KEY = 'willowbrook-current-guide';

export function resetGeneration(storage: Storage | null) {
  try {
    const epoch = Number(storage?.getItem(RESET_KEY));
    return Number.isSafeInteger(epoch) && epoch > 0 ? epoch : 0;
  } catch {
    return 0;
  }
}

export function wasReset(storage: Storage | null, generation: number) {
  return resetGeneration(storage) > generation;
}
