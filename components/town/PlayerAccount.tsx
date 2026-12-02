'use client';

import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import { CloudDownload, CloudUpload } from 'lucide-react';
import {
  decodeTown,
  getLevel,
  type ActionResult,
  type Town,
} from '@/lib/town/town-state';
import './save-transfer.css';

interface Backup {
  version: number;
  savedAt: string;
}
interface Account {
  available: boolean;
  player?: { id: string; email: string } | null;
  backup?: Backup | null;
}
interface Props {
  focusOnOpen?: boolean;
  town: Town;
  restore: (town: Town, expectedRevision: number) => Promise<ActionResult>;
}

async function accountRequest<T>(body?: object): Promise<T> {
  const response = await fetch('/api/player', {
    method: body ? 'POST' : 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error(
      'Cloud accounts are unavailable here. You can still export this town.',
    );
  }
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok)
    throw new Error(data.error || 'The account service is unavailable.');
  return data;
}

function describe(town: Town) {
  return `Level ${getLevel(town.xp)} · Day ${town.crew.day} · ${town.coins.toLocaleString()} coins`;
}

export function PlayerAccount({ town, restore, focusOnOpen }: Props) {
  const heading = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focusOnOpen) return;
    const frame = requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusOnOpen]);
  const [account, setAccount] = useState<Account | null>(null);
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [incoming, setIncoming] = useState<{
    town: Town;
    revision: number;
    playerId: string;
    version: number;
  } | null>(null);
  const [replaceBackup, setReplaceBackup] = useState(false);
  const inFlight = useRef(false);
  const player = account?.player;
  const backup = account?.backup;

  useEffect(() => {
    let active = true;
    accountRequest<Account>()
      .then((result) => {
        if (active) setAccount(result);
      })
      .catch(() => {
        if (active) setAccount({ available: false });
      });
    return () => {
      active = false;
    };
  }, []);

  async function run(work: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNote('');
    try {
      await work();
    } catch (error) {
      setNote(
        error instanceof Error
          ? error.message
          : 'Could not reach your account. Please try again.',
      );
      setIncoming(null);
      setReplaceBackup(false);
      try {
        setAccount(await accountRequest<Account>());
      } catch {
        /* Keep the last known account for a retry. */
      }
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      const result = await accountRequest<{ verification: boolean }>({
        action: mode,
        email: email.trim(),
        password,
      });
      setPassword('');
      const fresh = await accountRequest<Account>();
      setAccount(fresh);
      setNote(
        fresh.player
          ? 'Signed in. Your town on this device is still open.'
          : result.verification
            ? 'Check your email to finish signing in.'
            : 'Your browser could not keep the session. Please allow cookies and sign in again.',
      );
    });
  }

  function save() {
    if (!player) return;
    void run(async () => {
      const result = await accountRequest<{ backup: Backup }>({
        action: 'backup',
        playerId: player.id,
        version: backup?.version ?? 0,
        town,
      });
      setAccount({ ...account, available: true, backup: result.backup });
      setReplaceBackup(false);
      setNote('Cloud backup saved.');
    });
  }

  function review() {
    if (!player || !backup) return;
    void run(async () => {
      const result = await accountRequest<{ town: unknown }>({
        action: 'load',
        playerId: player.id,
        version: backup.version,
      });
      const candidate = decodeTown(JSON.stringify(result.town));
      if (!candidate) throw new Error('This cloud town could not be opened.');
      setIncoming({
        town: candidate,
        revision: town.revision,
        playerId: player.id,
        version: backup.version,
      });
    });
  }

  function accept() {
    if (!incoming) return;
    void run(async () => {
      const fresh = await accountRequest<Account>();
      setAccount(fresh);
      if (
        fresh.player?.id !== incoming.playerId ||
        fresh.backup?.version !== incoming.version
      ) {
        throw new Error(
          'The account or cloud copy changed. Review the latest backup.',
        );
      }
      const result = await restore(incoming.town, incoming.revision);
      setIncoming(null);
      setNote(
        result.ok
          ? 'Cloud town restored. Find the previous town under Town save.'
          : result.message,
      );
    });
  }

  return (
    <section
      className="wb-transfer wb-player-account"
      aria-labelledby={heading}
    >
      <h3 id={heading} ref={headingRef} tabIndex={-1}>
        Player account
      </h3>
      {!account ? (
        <p>Checking for a saved login…</p>
      ) : !account.available ? (
        <p>
          Playing on this device. Cloud accounts are unavailable here. You can
          export your town above.
        </p>
      ) : !player ? (
        <form onSubmit={submit}>
          <p>
            Keep a cloud copy for another device. You can also keep playing as a
            guest.
          </p>
          <label>
            Email
            <input
              type="email"
              autoComplete="username"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete={
                mode === 'register' ? 'new-password' : 'current-password'
              }
              minLength={mode === 'register' ? 8 : undefined}
              maxLength={128}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {mode === 'register' && <small>Use at least 8 characters.</small>}
          <div className="wb-transfer-buttons">
            <button
              type="submit"
              className="wb-confirm-restore"
              disabled={busy}
            >
              {mode === 'register' ? 'Create account' : 'Sign in'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setMode(mode === 'signin' ? 'register' : 'signin');
                setPassword('');
                setNote('');
              }}
            >
              {mode === 'signin' ? 'New player?' : 'Already registered?'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <p>
            Signed in as <b>{player.email}</b>. Your town stays on this device
            when you sign out.
          </p>
          <p>
            {backup
              ? 'Last cloud backup · ' +
                new Date(backup.savedAt).toLocaleString()
              : 'No cloud backup yet.'}
          </p>
          {incoming || replaceBackup ? (
            <div className="wb-transfer-confirm">
              <h4>
                {incoming
                  ? 'Replace the town on this device?'
                  : 'Replace your cloud backup?'}
              </h4>
              <p>
                <b>This device</b> {describe(town)}
              </p>
              {incoming && (
                <p>
                  <b>Cloud town</b> {describe(incoming.town)}
                </p>
              )}
              <p className="wb-transfer-hint">
                {incoming
                  ? 'You can recover the current town from Town save.'
                  : 'This saves the town open on this device to your signed-in account.'}
              </p>
              <div className="wb-transfer-buttons">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setIncoming(null);
                    setReplaceBackup(false);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="wb-confirm-restore"
                  disabled={busy}
                  onClick={incoming ? accept : save}
                >
                  {incoming ? 'Restore cloud town' : 'Replace cloud backup'}
                </button>
              </div>
            </div>
          ) : (
            <div className="wb-transfer-buttons">
              <button
                type="button"
                disabled={busy}
                onClick={() => (backup ? setReplaceBackup(true) : save())}
              >
                <CloudUpload size={16} />
                Back up this town
              </button>
              {backup && (
                <button type="button" disabled={busy} onClick={review}>
                  <CloudDownload size={16} />
                  Review cloud town
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await accountRequest({
                      action: 'signout',
                      playerId: player.id,
                    });
                    setAccount({ available: true, player: null, backup: null });
                    setEmail('');
                    setMode('signin');
                    setNote('Signed out. Your local town is still open.');
                  })
                }
              >
                Sign out
              </button>
            </div>
          )}
        </>
      )}
      <output aria-live="polite">{note}</output>
    </section>
  );
}
