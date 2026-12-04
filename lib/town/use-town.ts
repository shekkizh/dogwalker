'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BUILDINGS,
  createTown,
  getLevel,
  getOrders,
  plotChangedDuringJob,
  type ActionResult,
  type Town,
  type TownAction,
} from './town-state';

import {
  readSave,
  replaceTownSave,
  writeSave,
  withSaveLock,
  primaryKey,
  STORAGE_WARNING,
  CONFLICT_WARNING,
  saveDiverged,
} from './storage';

import {
  GUIDE_KEY,
  RESET_KEY,
  POSITION_PREFIX,
  saveBoundary,
} from './save-keys';

const CHANGED = 'willowbrook-town-saved';

function reopenAfterReset() {
  try {
    sessionStorage.removeItem(GUIDE_KEY);
  } catch {
    // The guide also checks the current save generation.
  }
  window.location.reload();
  return { ok: false, message: 'Your local town was reset.' };
}

function readSnapshot(storage: Storage | null) {
  try {
    const boundary = saveBoundary(storage);
    return { ...readSave(storage, boundary), boundary };
  } catch {
    return { ...readSave(null), boundary: undefined };
  }
}

function resetDuringWrite(storage: Storage | null, epoch: number | undefined) {
  if (epoch === undefined) return false;
  try {
    return saveBoundary(storage).epoch !== epoch;
  } catch {
    return false;
  }
}

function storageArea() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function useTown() {
  const [town, setTown] = useState(() => createTown(0));
  const [now, setNow] = useState(0);
  const [ready, setReady] = useState(false);
  const [saveWarning, setSaveWarning] = useState('');
  const current = useRef(town);
  const unsaved = useRef(false);
  const lastDurable = useRef<Town | null>(null);
  const initialized = useRef(false);
  const epoch = useRef(0);

  const updateTown = useCallback((next: Town) => {
    current.current = next;
    setTown(next);
  }, []);

  useEffect(() => {
    let mounted = true;
    const storage = storageArea();
    function reload() {
      const saved = readSnapshot(storage);
      if (
        initialized.current &&
        saved.boundary &&
        saved.boundary.epoch !== epoch.current
      ) {
        reopenAfterReset();
        return;
      }
      if (unsaved.current) {
        if (
          saved.warning !== STORAGE_WARNING &&
          saveDiverged(lastDurable.current, saved.town)
        )
          setSaveWarning(CONFLICT_WARNING);
        return;
      }
      lastDurable.current = saved.town;
      if (saved.town) updateTown(saved.town);
      if (saved.warning) setSaveWarning(saved.warning);
    }
    function onLocalSave(event: Event) {
      const next = (event as CustomEvent<Town>).detail;
      if (unsaved.current) {
        if (saveDiverged(lastDurable.current, next))
          setSaveWarning(CONFLICT_WARNING);
        return;
      }
      lastDurable.current = next;
      if (next !== current.current) updateTown(next);
    }
    function onStorage(event: StorageEvent) {
      const key = event.key;
      if (
        key === null ||
        key === RESET_KEY ||
        key.startsWith(RESET_KEY + ':') ||
        key === primaryKey(epoch.current)
      ) {
        reload();
      } else if (
        epoch.current &&
        event.newValue !== null &&
        (key.startsWith(primaryKey(0)) || key.startsWith(POSITION_PREFIX))
      ) {
        void import('./reset-save')
          .then(({ retireKey }) => {
            if (storage)
              retireKey(
                storage,
                key,
                epoch.current,
                saveBoundary(storage).generation,
              );
          })
          .catch(() => {});
      }
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) reload();
    }
    let clock: number | undefined;
    function syncClock() {
      window.clearInterval(clock);
      clock = undefined;
      if (document.hidden) return;
      setNow(Date.now());
      clock = window.setInterval(() => setNow(Date.now()), 1000);
    }
    function mountTown() {
      if (!mounted) return;
      const timestamp = Date.now();
      const saved = readSnapshot(storage);
      const next = saved.town ?? createTown(timestamp);
      epoch.current = saved.boundary?.epoch ?? 0;
      const boundary = saved.boundary;
      if (storage && boundary?.epoch) {
        void import('./reset-save')
          .then(({ retireOldSaves }) => {
            retireOldSaves(storage, boundary.epoch, boundary.generation);
          })
          .catch(() => {});
      }
      if (!saved.town) next.generation = saved.boundary?.generation ?? 0;
      let warning = saved.warning;
      if (
        !saved.town &&
        (saved.warning === STORAGE_WARNING ||
          !writeSave(storage, null, next, saved.boundary))
      ) {
        warning = STORAGE_WARNING;
        unsaved.current = true;
      } else lastDurable.current = next;
      updateTown(next);
      setNow(timestamp);
      setSaveWarning(warning);
      initialized.current = true;
      setReady(true);
    }
    void withSaveLock(mountTown);
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener(CHANGED, onLocalSave);
    document.addEventListener('visibilitychange', syncClock);
    syncClock();
    return () => {
      mounted = false;
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener(CHANGED, onLocalSave);
      document.removeEventListener('visibilitychange', syncClock);
      window.clearInterval(clock);
    };
  }, [updateTown]);

  const perform = useCallback(
    async (action: TownAction, orderedFrom?: Town): Promise<ActionResult> => {
      if (!initialized.current)
        return { ok: false, message: 'Your town is opening.' };
      const seen = orderedFrom ?? current.current;
      const intended =
        'plot' in action
          ? { ...action, district: action.district ?? seen.activeDistrict }
          : action.type === 'deliver'
            ? {
                ...action,
                id: action.id ?? seen.orders[action.slot]?.id,
                expectedParcel: seen.districts[
                  action.district ?? seen.activeDistrict
                ]
                  ? getOrders(seen, action.district)[action.slot] !==
                    seen.orders[action.slot]
                  : false,
                district: action.district ?? seen.activeDistrict,
              }
            : action;
      const actions = await import('./actions').catch(() => null);
      if (!actions)
        return {
          ok: false,
          message:
            'Town actions could not load. Try again when the connection returns.',
        };
      const storage = storageArea();
      const transact = () => {
        const saved = readSnapshot(storage);
        if (saved.boundary && saved.boundary.epoch !== epoch.current) {
          return reopenAfterReset();
        }
        if (
          unsaved.current &&
          saved.warning !== STORAGE_WARNING &&
          saveDiverged(lastDurable.current, saved.town)
        ) {
          setSaveWarning(CONFLICT_WARNING);
          return { ok: false, message: CONFLICT_WARNING };
        }
        if (!unsaved.current && saved.town) lastDurable.current = saved.town;
        if (saved.town && saved.town.generation !== seen.generation) {
          unsaved.current = false;
          updateTown(saved.town);
          return {
            ok: false,
            message:
              'The town was restored in another tab. Try the action again.',
          };
        }
        const previous = unsaved.current
          ? current.current
          : (saved.town ?? current.current);
        if (
          orderedFrom &&
          (previous.generation !== seen.generation ||
            previous.activeDistrict !== seen.activeDistrict)
        ) {
          updateTown(previous);
          return {
            ok: false,
            message:
              'Your town changed while Maya was on the way. Choose the job again.',
          };
        }
        if (orderedFrom && 'plot' in action) {
          const owner = action.district ?? seen.activeDistrict;
          const before = seen.districts[owner]?.plots[action.plot];
          const after = previous.districts[owner]?.plots[action.plot];
          if (plotChangedDuringJob(before, after)) {
            updateTown(previous);
            return {
              ok: false,
              message:
                'That plot changed before Maya finished. Its current batch is safe.',
            };
          }
        }
        if (
          action.type === 'expand' &&
          previous.districts.length !== seen.districts.length
        ) {
          updateTown(previous);
          return { ok: false, message: 'Your new district is already open.' };
        }
        if (intended.type === 'upgrade') {
          const district = intended.district ?? seen.activeDistrict;
          const expected =
            seen.districts[district]?.plots[intended.plot]?.level;
          const currentLevel =
            previous.districts[district]?.plots[intended.plot]?.level;
          if (currentLevel !== expected) {
            updateTown(previous);
            return {
              ok: false,
              message: 'The building upgrade has already been applied.',
            };
          }
        }
        const timestamp = Date.now();
        const result = actions.applyAction(previous, intended, timestamp);
        setNow(timestamp);
        updateTown(result.town);
        if (result.town !== previous) {
          const stored =
            saved.warning !== STORAGE_WARNING &&
            writeSave(storage, previous, result.town, saved.boundary);
          if (resetDuringWrite(storage, saved.boundary?.epoch)) {
            return reopenAfterReset();
          }
          unsaved.current = !stored;
          if (stored) lastDurable.current = result.town;
          setSaveWarning(stored ? '' : STORAGE_WARNING);
          if (stored)
            window.dispatchEvent(
              new CustomEvent(CHANGED, { detail: result.town }),
            );
        }
        let message = result.message;
        const before = getLevel(previous.xp);
        const after = getLevel(result.town.xp);
        if (result.ok && after > before) {
          const unlocks = Object.values(BUILDINGS).filter(
            (b) => b.level > before && b.level <= after,
          );
          message += ` Level ${after}!`;
          if (unlocks.length)
            message += ` ${unlocks.map((b) => b.name).join(' and ')} unlocked.`;
        }
        if (
          result.ok &&
          ('plot' in intended || intended.type === 'fundProject')
        ) {
          const id = intended.district ?? previous.activeDistrict;
          const prior = previous.districts[id].gathering;
          const next = result.town.districts[id].gathering;
          if (next.offered?.length && next.progress > prior.progress)
            message += ' Your district gathering is ready.';
        }
        return { ok: result.ok, message, harvest: result.harvest };
      };
      return withSaveLock(transact);
    },
    [updateTown],
  );

  const restore = useCallback(
    async (
      incoming: Town | null,
      expectedRevision: number,
    ): Promise<ActionResult> => {
      const resetter = incoming ? null : await import('./reset-save');
      return withSaveLock(() => {
        const storage = storageArea();
        const saved = readSnapshot(storage);
        if (saved.boundary && saved.boundary.epoch !== epoch.current) {
          return reopenAfterReset();
        }
        if (
          unsaved.current &&
          saved.warning !== STORAGE_WARNING &&
          saveDiverged(lastDurable.current, saved.town)
        ) {
          setSaveWarning(CONFLICT_WARNING);
          return { ok: false, message: CONFLICT_WARNING };
        }
        const previous = unsaved.current
          ? current.current
          : (saved.town ?? current.current);
        if (saved.warning === STORAGE_WARNING)
          return {
            ok: false,
            message:
              'Browser storage is unavailable. Your current town is still open.',
          };
        if (
          previous.revision !== expectedRevision ||
          (saved.town && saved.town.generation !== current.current.generation)
        ) {
          if (saved.town) updateTown(saved.town);
          return {
            ok: false,
            message:
              'Your town changed. Review the new totals and confirm again.',
          };
        }
        const next = resetter
          ? resetter.resetTownSave(storage, previous, saved.boundary)
          : incoming &&
            replaceTownSave(storage, previous, incoming, saved.boundary);
        if (!next)
          return {
            ok: false,
            message: incoming
              ? 'There is not enough writable storage for both towns. Your current town is still open.'
              : 'The local town could not be reset. Check your browser storage and try again.',
          };
        if (!incoming) {
          reopenAfterReset();
          return { ok: true, message: 'Your fresh Riverbend town is ready.' };
        }
        if (resetDuringWrite(storage, saved.boundary?.epoch)) {
          return reopenAfterReset();
        }
        unsaved.current = false;
        lastDurable.current = next;
        updateTown(next);
        setNow(Date.now());
        setSaveWarning('');
        window.dispatchEvent(new CustomEvent(CHANGED, { detail: next }));
        return {
          ok: true,
          message: 'Town restored. Your previous town is available below.',
        };
      });
    },
    [updateTown],
  );

  const reset = useCallback(
    (revision: number) => restore(null, revision),
    [restore],
  );
  return { town, now, ready, perform, restore, reset, saveWarning };
}
