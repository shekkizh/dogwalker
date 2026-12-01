'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyAction,
  createTown,
  type ActionResult,
  type Town,
  type TownAction,
} from './simulation';

import {
  readSave,
  writeSave,
  withSaveLock,
  SAVE_KEY,
  STORAGE_WARNING,
} from './storage';

const CHANGED = 'willowbrook-town-saved';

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
  const initialized = useRef(false);

  const updateTown = useCallback((next: Town) => {
    current.current = next;
    setTown(next);
  }, []);

  useEffect(() => {
    let mounted = true;
    const storage = storageArea();
    function reload() {
      if (unsaved.current) return;
      const saved = readSave(storage);
      if (saved.town) updateTown(saved.town);
      if (saved.warning) setSaveWarning(saved.warning);
    }
    function onLocalSave(event: Event) {
      const next = (event as CustomEvent<Town>).detail;
      if (!unsaved.current && next !== current.current) updateTown(next);
    }
    function onStorage(event: StorageEvent) {
      if (event.key === SAVE_KEY || event.key === null) reload();
    }
    function updateClock() {
      if (!document.hidden) setNow(Date.now());
    }
    function mountTown() {
      if (!mounted) return;
      const timestamp = Date.now();
      const saved = readSave(storage);
      const next = saved.town ?? createTown(timestamp);
      let warning = saved.warning;
      if (!saved.town && !writeSave(storage, null, next)) {
        warning = STORAGE_WARNING;
        unsaved.current = true;
      }
      updateTown(next);
      setNow(timestamp);
      setSaveWarning(warning);
      initialized.current = true;
      setReady(true);
    }
    void withSaveLock(mountTown);
    window.addEventListener('storage', onStorage);
    window.addEventListener(CHANGED, onLocalSave);
    document.addEventListener('visibilitychange', updateClock);
    const timer = window.setInterval(updateClock, 1000);
    return () => {
      mounted = false;
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(CHANGED, onLocalSave);
      document.removeEventListener('visibilitychange', updateClock);
      window.clearInterval(timer);
    };
  }, [updateTown]);

  const perform = useCallback(
    async (action: TownAction): Promise<ActionResult> => {
      if (!initialized.current)
        return { ok: false, message: 'Your town is opening.' };
      const seen = current.current;
      const intended =
        'plot' in action
          ? { ...action, district: action.district ?? seen.activeDistrict }
          : action.type === 'deliver'
            ? { ...action, id: action.id ?? seen.orders[action.slot]?.id }
            : action;
      const storage = storageArea();
      const transact = () => {
        const saved = readSave(storage);
        const previous = unsaved.current
          ? current.current
          : (saved.town ?? current.current);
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
        const result = applyAction(previous, intended, timestamp);
        setNow(timestamp);
        updateTown(result.town);
        if (result.town !== previous) {
          const stored = writeSave(storage, previous, result.town);
          unsaved.current = !stored;
          setSaveWarning(stored ? '' : STORAGE_WARNING);
          if (stored)
            window.dispatchEvent(
              new CustomEvent(CHANGED, { detail: result.town }),
            );
        }
        return { ok: result.ok, message: result.message };
      };
      return withSaveLock(transact);
    },
    [updateTown],
  );

  return { town, now, ready, perform, saveWarning };
}
