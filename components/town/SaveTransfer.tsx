'use client';

import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Download, Upload, Undo2, RotateCcw } from 'lucide-react';
import {
  decodeTown,
  getLevel,
  type ActionResult,
  type Town,
} from '@/lib/town/town-state';
import { RESTORE_BACKUP_KEY } from '@/lib/town/storage';
import './save-transfer.css';

interface Props {
  town: Town;
  restore: (incoming: Town, expectedRevision: number) => Promise<ActionResult>;
  reset: (expectedRevision: number) => Promise<ActionResult>;
}

function describe(town: Town) {
  const districts = town.districts.length;
  return `Level ${getLevel(town.xp)} · ${districts.toLocaleString()} ${districts === 1 ? 'district' : 'districts'} · ${town.coins.toLocaleString()} coins`;
}

function hasPreviousTown() {
  try {
    return Boolean(localStorage.getItem(RESTORE_BACKUP_KEY));
  } catch {
    return false;
  }
}

export function SaveTransfer({ town, restore, reset }: Props) {
  const [candidate, setCandidate] = useState<Town | null>(null);
  const [reviewRevision, setReviewRevision] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const resetButton = useRef<HTMLButtonElement>(null);
  const confirmHeading = useRef<HTMLHeadingElement>(null);
  const processing = useRef(false);
  const id = useId();

  useEffect(() => {
    if (candidate || reviewRevision !== null) confirmHeading.current?.focus();
  }, [candidate, reviewRevision]);

  function exportTown() {
    let url: string | undefined;
    const link = document.createElement('a');
    try {
      const file = new Blob([JSON.stringify(town)], {
        type: 'application/json',
      });
      url = URL.createObjectURL(file);
      link.href = url;
      link.download = `willowbrook-level-${getLevel(town.xp)}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      setNote('Town file prepared for download.');
    } catch {
      setNote('The town file could not be downloaded.');
    } finally {
      link.remove();
      if (url) {
        const created = url;
        window.setTimeout(() => URL.revokeObjectURL(created), 1000);
      }
    }
  }

  function preview(raw: string | null) {
    const decoded = decodeTown(raw);
    setCandidate(decoded);
    setNote(decoded ? '' : 'Choose a valid Willowbrook town JSON file.');
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      setNote('This file is too large. Choose a town file under 16 MB.');
      return;
    }
    setBusy(true);
    try {
      preview(await file.text());
    } catch {
      setNote('The town file could not be opened.');
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!candidate || processing.current) return;
    processing.current = true;
    setBusy(true);
    try {
      const result = await restore(candidate, town.revision);
      setNote(result.message);
      if (result.ok) {
        setCandidate(null);
        requestAnimationFrame(() => importButton.current?.focus());
      }
    } catch {
      setNote('The town could not be restored. Please try again.');
    } finally {
      processing.current = false;
      setBusy(false);
    }
  }

  async function confirmReset() {
    if (reviewRevision === null || processing.current) return;
    processing.current = true;
    setBusy(true);
    try {
      const result = await reset(reviewRevision);
      setNote(result.message);
      if (!result.ok) {
        setReviewRevision(null);
        requestAnimationFrame(() => resetButton.current?.focus());
      }
    } catch {
      setNote('The local town could not be reset. Try again.');
    } finally {
      processing.current = false;
      setBusy(false);
    }
  }

  function cancelReset() {
    setReviewRevision(null);
    setNote('Reset canceled.');
    requestAnimationFrame(() => resetButton.current?.focus());
  }

  function cancel() {
    setCandidate(null);
    setNote('Restore canceled.');
    requestAnimationFrame(() => importButton.current?.focus());
  }

  return (
    <section className="wb-transfer" aria-labelledby={id}>
      <h3 id={id}>Town save</h3>
      {!candidate && reviewRevision === null && (
        <>
          <div className="wb-transfer-buttons">
            <button type="button" disabled={busy} onClick={exportTown}>
              <Download size={15} />
              Export town
            </button>
            <button
              type="button"
              ref={importButton}
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            >
              <Upload size={15} />
              Import town
            </button>
            <button
              type="button"
              ref={resetButton}
              disabled={busy}
              onClick={() => {
                setNote('');
                setReviewRevision(town.revision);
              }}
            >
              <RotateCcw size={15} />
              Reset town
            </button>
          </div>
          {hasPreviousTown() && (
            <button
              type="button"
              className="wb-previous"
              disabled={busy}
              onClick={() => {
                try {
                  preview(window.localStorage.getItem(RESTORE_BACKUP_KEY));
                } catch {
                  setNote('Your previous town could not be opened.');
                }
              }}
            >
              <Undo2 size={14} />
              Review previous town
            </button>
          )}
        </>
      )}
      <input
        type="file"
        ref={fileInput}
        accept="application/json,.json"
        aria-label="Choose town save file"
        hidden
        onChange={readFile}
      />
      {candidate && (
        <div className="wb-transfer-confirm">
          <h4 tabIndex={-1} ref={confirmHeading}>
            Replace your current town?
          </h4>
          <p>
            <b>Incoming town</b>
            <span>{describe(candidate)}</span>
          </p>
          <p>
            <b>Current town</b>
            <span>{describe(town)}</span>
          </p>
          <p className="wb-transfer-hint">
            You can recover the current town from these settings.
          </p>
          <div className="wb-transfer-buttons">
            <button type="button" disabled={busy} onClick={cancel}>
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              className="wb-confirm-restore"
              onClick={() => void confirm()}
            >
              Replace town
            </button>
          </div>
        </div>
      )}
      {reviewRevision !== null && (
        <div className="wb-transfer-confirm">
          <h4 tabIndex={-1} ref={confirmHeading}>
            Start over in Riverbend?
          </h4>
          <p>
            This permanently erases your local town progress and recovery copies
            across all open Willowbrook tabs in this browser.
          </p>
          <p className="wb-transfer-hint">
            Your account, cloud backup, exported files, and sound and motion
            settings are kept.
          </p>
          <div className="wb-transfer-buttons">
            <button type="button" disabled={busy} onClick={cancelReset}>
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              className="wb-confirm-reset"
              onClick={() => void confirmReset()}
            >
              Erase local town
            </button>
          </div>
        </div>
      )}
      <output aria-live="polite">{note}</output>
    </section>
  );
}
