import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createTown, applyAction } from '../lib/town/simulation.ts';

// The browser module uses Vite's extensionless imports. Bundle it in memory so
// Node runs the same adapter, without a DOM, a server, or any generated files.
const { outputFiles } = await build({
  entryPoints: [
    fileURLToPath(new URL('../lib/town/storage.ts', import.meta.url)),
  ],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  write: false,
});
const {
  readSave,
  writeSave,
  replaceTownSave,
  withSaveLock,
  SAVE_KEY,
  RESTORE_BACKUP_KEY,
} = await import(
  'data:text/javascript;base64,' +
    Buffer.from(outputFiles[0].contents).toString('base64')
);

class QuotaStorage {
  values = new Map();
  quota = Infinity;
  getItem(key) {
    return this.values.get(key) ?? null;
  }
  removeItem(key) {
    this.values.delete(key);
  }
  setItem(key, value) {
    const next = new Map(this.values).set(key, value);
    const bytes = [...next.values()].reduce(
      (total, text) => total + text.length,
      0,
    );
    if (bytes > this.quota) throw new Error('Quota exceeded');
    this.values = next;
  }
}

test('corrupt primary restores the previous verified town; a later action repairs the save', () => {
  const storage = new QuotaStorage();
  const original = createTown(1);
  const next = applyAction(original, { type: 'collect', plot: 0 }, 1).town;
  assert.equal(writeSave(storage, null, original), true);
  assert.equal(writeSave(storage, original, next), true);
  assert.deepEqual(readSave(storage).town, next);
  storage.setItem(SAVE_KEY, 'truncated');
  const restored = readSave(storage);
  assert.deepEqual(restored.town, original);
  assert.match(restored.warning, /restored/i);
  assert.equal(writeSave(storage, restored.town, next), true);
  assert.deepEqual(readSave(storage), { town: next, warning: '' });
});

test('near quota prioritizes the live town, and a rejected write preserves the last saved town', () => {
  const storage = new QuotaStorage();
  const initial = createTown(1);
  assert.equal(writeSave(storage, null, initial), true);
  const large = {
    ...initial,
    pendingWalks: Array.from({ length: 15 }, (_, i) => 'long-walk-ticket-' + i),
  };
  storage.quota = JSON.stringify(initial).length * 2 + 1;
  assert.equal(writeSave(storage, initial, large), true);
  assert.deepEqual(readSave(storage).town, large);
  storage.quota = 50;
  assert.equal(writeSave(storage, large, { ...large, xp: 1 }), false);
  assert.deepEqual(readSave(storage).town, large);
  assert.ok(readSave(null).warning);
  assert.equal(writeSave(null, initial, large), false);
});

test('concurrent windows cannot fill the same order twice, and transaction failures run only once', async () => {
  const storage = new QuotaStorage();
  const initial = createTown(1);
  writeSave(storage, null, initial);
  const action = { type: 'deliver', slot: 1, id: initial.orders[1].id };
  const redeem = () =>
    withSaveLock(() => {
      const previous = readSave(storage).town;
      const result = applyAction(previous, action, 1);
      if (result.ok) writeSave(storage, previous, result.town);
      return result.ok;
    });
  const results = await Promise.all([redeem(), redeem()]);
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(readSave(storage).town.delivered, 1);
  let calls = 0;
  await assert.rejects(
    withSaveLock(() => {
      calls++;
      throw new Error('failed');
    }),
  );
  assert.equal(calls, 1);
});

test('portable restores retain the displaced town after play and failed imports preserve all saved copies', () => {
  const storage = new QuotaStorage();
  const original = createTown(1);
  writeSave(storage, null, original);
  const incoming = applyAction(original, { type: 'collect', plot: 0 }, 1).town;
  incoming.pendingWalks.push('from-another-device');
  const restored = replaceTownSave(storage, original, incoming);
  assert.equal(restored.inventory.wheat, 5);
  assert.equal(restored.generation, original.generation + 1);
  assert.deepEqual(restored.pendingWalks, []);
  assert.deepEqual(JSON.parse(storage.getItem(RESTORE_BACKUP_KEY)), original);
  const next = applyAction(restored, { type: 'deliver', slot: 0 }, 1).town;
  assert.equal(writeSave(storage, restored, next), true);
  assert.deepEqual(JSON.parse(storage.getItem(RESTORE_BACKUP_KEY)), original);

  const preFailure = new Map(storage.values);
  storage.quota =
    [...preFailure.values()].reduce((n, v) => n + v.length, 0) + 10;
  const large = {
    ...original,
    districts: Array.from({ length: 40 }, (_, id) => ({
      ...original.districts[0],
      id,
    })),
  };
  assert.equal(replaceTownSave(storage, next, large), null);
  assert.deepEqual(storage.values, preFailure);
  assert.deepEqual(readSave(storage).town, next);
  assert.equal(replaceTownSave(null, next, incoming), null);
});
