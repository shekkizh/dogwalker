import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createTown, applyAction } from '../lib/town/simulation.ts';

// The browser module uses Vite's extensionless imports. Bundle it in memory so
// Node runs the same adapter, without a DOM, a server, or any generated files.
const { outputFiles } = await build({
  stdin: {
    contents:
      "export * from './storage.ts'; export * from './save-keys.ts'; export * from './reset-save.ts';",
    resolveDir: fileURLToPath(new URL('../lib/town/', import.meta.url)),
  },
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
  readPreviousTown,
  resetTownSave,
  saveBoundary,
  primaryKey,
  resetKey,
  SAVE_KEY,
  RESTORE_BACKUP_KEY,
} = await import(
  'data:text/javascript;base64,' +
    Buffer.from(outputFiles[0].contents).toString('base64')
);

class QuotaStorage {
  values = new Map();
  quota = Infinity;
  get length() {
    return this.values.size;
  }
  key(index) {
    return [...this.values.keys()][index] ?? null;
  }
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
  const funded = { ...initial, coins: 1000 };
  const large = applyAction(funded, { type: 'expand' }, 2).town;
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
  const restored = replaceTownSave(storage, original, incoming);
  assert.equal(restored.inventory.wheat, 5);
  assert.equal(restored.generation, original.generation + 1);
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

test('stale raw writes and restore copies cannot replace a reset town or its subsequent progress', () => {
  const store = new QuotaStorage();
  const first = createTown(1);
  writeSave(store, null, first);
  const old = saveBoundary(store);
  const fresh = resetTownSave(store, first, old);
  assert.deepEqual(readSave(store).town, fresh);
  const current = saveBoundary(store);
  const harvested = applyAction(
    fresh,
    { type: 'collect', plot: 0 },
    Date.now() + 1,
  ).town;
  assert.ok(writeSave(store, fresh, harvested, current));
  assert.equal(store.getItem(SAVE_KEY), null);

  // Finish operations that already read their source before the reset, including
  // a restore which independently advanced its old generation to the new value.
  writeSave(store, first, { ...first, coins: 50000 }, old);
  replaceTownSave(store, first, { ...first, coins: 60000 }, old);
  assert.deepEqual(readSave(store).town, harvested);
  assert.equal(readPreviousTown(store), null);
  const imported = replaceTownSave(store, harvested, first, current);
  assert.deepEqual(readSave(store).town, imported);
  assert.deepEqual(JSON.parse(readPreviousTown(store)), harvested);

  // Only recovery from the active epoch is eligible, even if a previous
  // version writes a higher revision into every retired raw key.
  for (const key of [SAVE_KEY, SAVE_KEY + '-previous', RESTORE_BACKUP_KEY]) {
    store.setItem(
      key,
      JSON.stringify({ ...first, revision: 999, generation: 999 }),
    );
  }
  store.setItem(primaryKey(current.epoch), 'invalid');
  assert.deepEqual(readSave(store).town, harvested);
  store.removeItem(primaryKey(current.epoch) + '-previous');
  store.removeItem(primaryKey(current.epoch) + '-before-restore');
  assert.deepEqual(readSave(store).town, fresh);
  assert.equal(readPreviousTown(store), null);
});

test('a late duplicate reset cannot overwrite play in its epoch or roll back a later reset', () => {
  const store = new QuotaStorage();
  const original = createTown(1);
  writeSave(store, null, original);
  const before = saveBoundary(store);
  const setItem = store.setItem.bind(store);
  let harvested;
  store.setItem = (key, value) => {
    if (key === resetKey(1)) {
      // Yield just before publishing. A second tab finishes its own
      // confirmation and plays the new town before the suspended call resumes.
      store.setItem = setItem;
      const fresh = resetTownSave(store, original, before);
      harvested = applyAction(
        fresh,
        { type: 'collect', plot: 0 },
        Date.now() + 1,
      ).town;
      assert.ok(writeSave(store, fresh, harvested));
    }
    setItem(key, value);
  };
  assert.ok(resetTownSave(store, original, before));
  assert.deepEqual(readSave(store).town, harvested);
  const committed = store.getItem(resetKey(1));
  const again = resetTownSave(store, harvested);
  const next = applyAction(
    again,
    { type: 'collect', plot: 0 },
    Date.now() + 1,
  ).town;
  writeSave(store, again, next);
  const stale = JSON.parse(committed);
  store.setItem(
    resetKey(1),
    JSON.stringify({ ...stale, openedAt: stale.openedAt + 30 }),
  );
  assert.deepEqual(readSave(store).town, next);
  assert.equal(saveBoundary(store).epoch, 2);
  assert.equal(resetTownSave(store, original, before), null);
});

test('failure to publish a reset leaves the old town and local recovery intact', () => {
  const store = new QuotaStorage();
  const town = createTown(1);
  store.setItem(SAVE_KEY, JSON.stringify(town));
  store.setItem(RESTORE_BACKUP_KEY, JSON.stringify(town));
  store.quota = 0;
  const before = new Map(store.values);
  assert.equal(resetTownSave(store, town), null);
  assert.deepEqual(store.values, before);
  assert.deepEqual(readSave(store).town, town);
});

test('a legacy numeric reset floor excludes older raw recovery copies', () => {
  const store = new QuotaStorage();
  const old = createTown(1);
  store.setItem('willowbrook-last-reset', '3');
  store.setItem(SAVE_KEY, JSON.stringify(old));
  store.setItem(RESTORE_BACKUP_KEY, JSON.stringify(old));
  assert.equal(readSave(store).town, null);
  assert.equal(readPreviousTown(store), null);
  const live = { ...old, generation: 3 };
  store.setItem(SAVE_KEY, JSON.stringify(live));
  assert.deepEqual(readSave(store).town, live);
  assert.deepEqual(readSave(store, saveBoundary(store)).town, live);
});

test('after reset a first harvest can fit beside its seed without a duplicate rolling copy', () => {
  const store = new QuotaStorage();
  const old = createTown(1);
  writeSave(store, null, old);
  const fresh = resetTownSave(store, old);
  const next = applyAction(
    fresh,
    { type: 'collect', plot: 0 },
    Date.now() + 1,
  ).town;
  store.quota = store.getItem(resetKey(1)).length + JSON.stringify(next).length;
  assert.equal(writeSave(store, fresh, next), true);
  assert.deepEqual(readSave(store).town, next);
  store.setItem(resetKey(1), '?');
  assert.deepEqual(readSave(store).town, next);
});
