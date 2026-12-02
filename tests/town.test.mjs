import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDINGS,
  applyAction,
  createTown,
  decodeTown,
  districtName,
  districtSpecialty,
  expansionCost,
  getLevel,
  getOrders,
  levelProgress,
  population,
  plotChangedDuringJob,
  productionDuration,
  upgradeCost,
} from '../lib/town/simulation.ts';

const start = 1700000000000;

function take(town, action, elapsed = 0) {
  const result = applyAction(town, action, start + elapsed);
  assert.equal(result.ok, true, result.message);
  return result.town;
}

test('first session can harvest, deliver, expand, return home and upgrade', () => {
  const initial = createTown(start);
  assert.equal(districtName(0), 'Riverbend');
  let town = take(initial, { type: 'collect', plot: 0 });
  assert.equal(town.inventory.wheat, 5);
  assert.equal(initial.inventory.wheat, 2);
  const oldOrder = town.orders[0];
  town = take(town, { type: 'deliver', slot: 0, id: oldOrder.id });
  assert.equal(town.inventory.wheat, 2);
  assert.ok(town.coins >= expansionCost(town));
  assert.notEqual(town.orders[0].id, oldOrder.id);
  assert.equal(town.orders[0].resident, 'Otis');
  assert.notEqual(town.orders[0].title, oldOrder.title);
  assert.equal(new Set(town.orders.map((order) => order.title)).size, 3);
  assert.equal(
    applyAction(town, { type: 'deliver', slot: 0, id: oldOrder.id }, start).ok,
    false,
  );
  town = take(town, { type: 'expand' });
  assert.equal(town.activeDistrict, 1);
  assert.equal(town.districts[1].plots.filter(Boolean).length, 1);
  const starter = town.districts[1].plots.findIndex(Boolean);
  town = take(town, { type: 'collect', plot: starter });
  const orchard = town.districts[1].plots[starter];
  assert.equal(districtSpecialty(1), 'apples');
  assert.equal(orchard.readyAt - start, BUILDINGS.orchard.duration * 0.75);
  town = take(town, { type: 'visit', district: 0 });
  assert.deepEqual(town.districts[0].plots[0], {
    kind: 'field',
    level: 1,
    readyAt: start + 18000,
    cycleMs: 18000,
    revision: 1,
  });
  town = take(town, { type: 'deliver', slot: 1 });
  const beforeUpgrade = town.coins;
  town = take(town, { type: 'upgrade', plot: 0 });
  assert.equal(
    town.coins,
    beforeUpgrade - upgradeCost(initial.districts[0].plots[0]),
  );
  assert.equal(town.districts[0].plots[0].level, 2);
  assert.ok(population(town) > population(initial));
});

test('construction preserves existing plots and validates funds, occupancy and unlocks', () => {
  let town = createTown(start);
  const original = town;
  assert.equal(
    applyAction(town, { type: 'build', plot: 5, kind: 'creamery' }, start).ok,
    false,
  );
  town = take(town, { type: 'build', plot: 4, kind: 'bakery' });
  assert.equal(town.districts[0].plots[4].readyAt, null);
  assert.equal(town.coins, original.coins - BUILDINGS.bakery.cost);
  assert.equal(original.districts[0].plots[4], null);
  assert.equal(town.districts[0].plots[0], original.districts[0].plots[0]);
  for (const action of [
    { type: 'build', plot: 4, kind: 'field' },
    { type: 'build', plot: 6, kind: 'field' },
    { type: 'expand' },
    { type: 'visit', district: 3 },
    { type: 'collect', plot: 5 },
  ]) {
    const result = applyAction(town, action, start);
    assert.equal(result.ok, false);
    assert.equal(result.town, town);
  }
});

test('workshop charges once, completes offline, and requires a new batch after collection', () => {
  let town = take(createTown(start), { type: 'produce', plot: 2 });
  assert.equal(town.inventory.wheat, 0);
  assert.equal(
    applyAction(town, { type: 'produce', plot: 2 }, start).ok,
    false,
  );
  assert.equal(
    applyAction(town, { type: 'collect', plot: 2 }, start + 1000).ok,
    false,
  );
  town = decodeTown(JSON.stringify(town));
  town = take(town, { type: 'collect', plot: 2 }, 365 * 86400000);
  assert.equal(town.inventory.bread, 2);
  assert.equal(town.districts[0].plots[2].readyAt, null);
  assert.equal(
    applyAction(town, { type: 'collect', plot: 2 }, start + 365 * 86400000).ok,
    false,
  );
  assert.equal(
    applyAction(town, { type: 'produce', plot: 2 }, start + 365 * 86400000).ok,
    false,
  );
});

test('order board refreshes and only requests production chains the town owns', () => {
  let town = createTown(start);
  // A creamery without a dairy cannot supply cheese. Exercise the board across
  // levels and slot sequences to ensure it still draws only obtainable goods.
  town = {
    ...town,
    coins: 1000,
    xp: 500,
    inventory: { wheat: 500, apples: 500, bread: 500, cheese: 0, milk: 0 },
  };
  town = take(town, { type: 'build', plot: 4, kind: 'creamery' });
  for (let i = 0; i < 100; i++) {
    const slot = i % 3;
    town = take(town, { type: 'deliver', slot });
    const order = getOrders(town)[slot];
    assert.ok(!order.needs.cheese && !order.needs.milk);
  }
  town = take(town, { type: 'build', plot: 5, kind: 'dairy' });
  town = take(town, { type: 'collect', plot: 5 }, 32000);
  town = take(town, { type: 'produce', plot: 4 }, 32000);
  town = take(town, { type: 'collect', plot: 4 }, 54000);
  assert.equal(town.inventory.cheese, 2);
});

test('districts remain individually addressable and names stay distinct over many expansions', () => {
  let town = { ...createTown(start), coins: 9000000 };
  const names = new Set();
  for (let id = 0; id < 300; id++) {
    names.add(districtName(id));
    town = take(town, { type: 'expand' });
  }
  assert.equal(names.size, 300);
  assert.equal(town.districts.length, 301);
  const lastPlot = town.districts[300].plots.findIndex(Boolean);
  assert.ok(town.districts[300].plots[lastPlot].readyAt <= start);
  town = take(town, { type: 'visit', district: 87 });
  assert.equal(town.activeDistrict, 87);
  assert.equal(town.districts[87].plots.filter(Boolean).length, 1);
});

test('city-walk saves keep earned balances and discard retired counters and tickets', () => {
  const original = createTown(start);
  assert.deepEqual(decodeTown(JSON.stringify(original)), original);
  const credited = {
    ...original,
    coins: original.coins + 70,
    xp: original.xp + 28,
  };
  const legacy = {
    ...credited,
    walks: 2,
    pendingWalks: ['abandoned-city-walk'],
  };
  assert.deepEqual(decodeTown(JSON.stringify(legacy)), credited);
  for (const broken of [
    '{',
    '[]',
    JSON.stringify({ ...original, coins: -4 }),
    JSON.stringify({ ...original, activeDistrict: 10 }),
    JSON.stringify({ ...original, inventory: { wheat: 2 } }),
  ]) {
    assert.equal(decodeTown(broken), null);
  }
});

test('level progress and production values agree at the boundaries', () => {
  assert.deepEqual(levelProgress(0), { level: 1, current: 0, required: 40 });
  assert.equal(getLevel(39), 1);
  assert.deepEqual(levelProgress(40), { level: 2, current: 0, required: 60 });
  assert.ok(
    productionDuration({ kind: 'field', level: 2 }) <
      productionDuration({ kind: 'field', level: 1 }),
  );
});

test('surplus goods can be sold even when every order asks for other stock', async () => {
  const { salePrice } = await import('../lib/town/simulation.ts');
  const initial = createTown(start);
  const town = take(initial, { type: 'sell', good: 'apples', quantity: 2 });
  assert.equal(town.inventory.apples, 0);
  assert.equal(town.coins, initial.coins + 2 * salePrice('apples'));
  assert.ok(2 * salePrice('apples') < initial.orders[1].coins);
  for (const quantity of [3, -1, 0, 0.5, NaN]) {
    assert.equal(
      applyAction(initial, { type: 'sell', good: 'apples', quantity }, start)
        .ok,
      false,
    );
  }
});

test('civic projects consume goods once, sustain recurring stages, and improve local harvests', async () => {
  const { getCivicProject } = await import('../lib/town/simulation.ts');
  let town = {
    ...createTown(start),
    xp: 10000,
    coins: 50000,
    inventory: { apples: 500, wheat: 500, bread: 500, milk: 500, cheese: 500 },
  };
  const first = getCivicProject(town);
  assert.equal(first.title, 'Riverside market');
  town = take(town, { type: 'fundProject', district: 0, stage: first.stage });
  assert.equal(town.coins, 50000 - first.cost);
  assert.equal(town.inventory.wheat, 500 - first.needs.wheat);
  assert.equal(getCivicProject(town).title, 'Festival pavilion');
  assert.equal(
    applyAction(
      town,
      { type: 'fundProject', district: 0, stage: first.stage },
      start,
    ).ok,
    false,
  );
  const originalCoins = town.coins;
  town = take(town, { type: 'collect', plot: 0 });
  assert.equal(town.coins, originalCoins + 3 + first.harvestBonus);
  for (let i = 2; i <= 20; i++)
    town = take(town, { type: 'fundProject', district: 0, stage: i });
  assert.equal(town.districts[0].civicStage, 20);
  town = take(town, { type: 'expand' });
  assert.equal(town.districts[1].civicStage, 0);
  const old = createTown(start);
  delete old.districts[0].civicStage;
  assert.equal(decodeTown(JSON.stringify(old)).districts[0].civicStage, 0);
});

test('a queued workshop start detects a complete intervening batch even after the bakery returns to idle', () => {
  // Older saves have no per-plot revision. Unrelated work must leave the
  // bakery actionable there, while its own start/harvest invalidates the job.
  let town = decodeTown(JSON.stringify(createTown(start)));
  const idle = town.districts[0].plots[2];
  town = take(town, { type: 'collect', district: 0, plot: 0 });
  assert.equal(plotChangedDuringJob(idle, town.districts[0].plots[2]), false);
  town = take(town, { type: 'produce', district: 0, plot: 2 });
  const cooking = town.districts[0].plots[2];
  assert.equal(cooking.revision, 1);
  town = take(
    town,
    { type: 'collect', district: 0, plot: 2 },
    BUILDINGS.bakery.duration,
  );
  town = decodeTown(JSON.stringify(town));
  const current = town.districts[0].plots[2];
  assert.equal(current.readyAt, idle.readyAt);
  assert.equal(current.revision, 2);
  assert.equal(plotChangedDuringJob(idle, current), true);
  assert.equal(plotChangedDuringJob(cooking, current), true);
  const fresh = take(
    town,
    { type: 'produce', district: 0, plot: 2 },
    BUILDINGS.bakery.duration,
  );
  assert.equal(fresh.inventory.wheat, town.inventory.wheat - 2);
});
