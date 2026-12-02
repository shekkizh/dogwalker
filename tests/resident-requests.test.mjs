import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAction,
  createTown,
  decodeTown,
  getOrders,
} from '../lib/town/simulation.ts';
import { getResidentRequest } from '../lib/town/resident-requests.ts';

const now = 1_700_000_000_000;

function deliver(town, slot, reward) {
  const result = applyAction(
    town,
    { type: 'deliver', slot, id: town.orders[slot].id, reward },
    now,
  );
  assert.ok(result.ok, result.message);
  return result.town;
}

test('Ravi can pay for apples or share bread for Iona’s ferry trip', () => {
  const start = createTown(now);
  const picnic = start.orders[1];
  const { exchange, site } = getResidentRequest(picnic);
  assert.equal(site, 'gathering');
  assert.equal(getResidentRequest(start.orders[2]).site, 'station');
  assert.equal(getResidentRequest(start.orders[0]).exchange, null);

  const cash = deliver(start, 1, 'coins');
  const basket = deliver(start, 1, 'exchange');
  assert.equal(cash.coins, start.coins + picnic.coins);
  assert.equal(basket.coins, start.coins + exchange.coins);
  assert.ok(basket.coins < cash.coins);
  assert.equal(basket.xp, cash.xp);
  assert.equal(basket.delivered, cash.delivered);
  assert.deepEqual(basket.inventory, {
    ...cash.inventory,
    bread: cash.inventory.bread + 1,
  });
  assert.equal(basket.inventory.apples, 0);
  assert.equal(basket.orders[2].resident, 'Iona');
  assert.equal(basket.orders[2].needs.bread - basket.inventory.bread, 1);
  assert.deepEqual(basket.orders, cash.orders);
  assert.deepEqual(decodeTown(JSON.stringify(basket)), basket);
  for (const action of [
    { slot: 1, id: picnic.id, reward: 'exchange' },
    { slot: 1, reward: 'exchange' },
    { slot: 1, id: basket.orders[1].id, reward: 'typo' },
  ]) {
    const stale = applyAction(basket, { type: 'deliver', ...action }, now);
    assert.equal(stale.ok, false);
    assert.equal(stale.town, basket);
  }
});

test('bartering uses the quoted market parcel and keeps a contribution due', () => {
  const town = createTown(now);
  town.districts[0].network.parcels = 1;
  town.inventory.apples = 1;
  const offer = getOrders(town)[1];
  assert.equal(offer.needs.apples, 1);
  const { exchange } = getResidentRequest(offer);
  const action = { type: 'deliver', slot: 1, id: offer.id, reward: 'exchange' };
  assert.equal(
    applyAction(town, { ...action, expectedParcel: false }, now).town,
    town,
  );
  const result = applyAction(town, { ...action, expectedParcel: true }, now);
  assert.ok(result.ok);
  assert.equal(result.town.coins, town.coins + exchange.coins);
  assert.equal(result.town.inventory.apples, 0);
  assert.equal(result.town.inventory[exchange.good], exchange.quantity);
  assert.equal(result.town.districts[0].network.parcels, 0);
});

test('a returning player keeps their pending requests and meets the traveling cast through ordinary deliveries', () => {
  const legacy = createTown(now);
  delete legacy.recentResidents;
  legacy.orders[1].resident = 'June';
  legacy.orders[1].coins = 57;
  let town = decodeTown(JSON.stringify(legacy));
  assert.deepEqual(town.orders, legacy.orders);
  const saved = town.orders[1];
  assert.equal(getResidentRequest(saved).exchange, null);
  assert.equal(getResidentRequest(saved).site, 'market');
  assert.equal(deliver(town, 1).coins, legacy.coins + 57);

  const cast = new Set();
  for (let i = 0; i < 24; i++) {
    town.inventory = { wheat: 50, apples: 50, bread: 50, milk: 0, cheese: 0 };
    const slot = i % 3;
    const previous = town.orders.map((o) => o.resident);
    town = deliver(town, slot);
    const order = town.orders[slot];
    cast.add(order.resident);
    assert.ok(!previous.includes(order.resident));
    assert.ok(getResidentRequest(order).exchange);
    assert.equal(town.recentResidents[0], previous[slot]);
    assert.ok(town.recentResidents.length <= 8);
    assert.deepEqual(decodeTown(JSON.stringify(town)), town);
  }
  for (const name of [
    'Iona',
    'Ravi',
    'Nell',
    'Kit',
    'Marisol',
    'Bram',
    'Zuri',
    'Finn',
  ])
    assert.ok(cast.has(name), name);
  assert.equal(
    decodeTown(JSON.stringify({ ...town, recentResidents: ['Ravi', 'Ravi'] })),
    null,
  );
});
